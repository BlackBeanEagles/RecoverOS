import { randomInt } from "node:crypto";
import { z } from "zod";
import { all, one, run, tx, uid, main, log } from "./db.ts";
export const actions = ["reattempt", "address", "payment-mode", "rto"] as const;
export const locales = ["en", "hi", "hinglish", "ta"] as const;
export const configSchema = z.object({
  brand: z.string().trim().min(1).max(100),
  rto: z.number().min(0).max(10000),
  enabled: z.boolean(),
  tone: z.enum(["Direct", "Warm", "Formal"]).default("Direct"),
  languages: z
    .array(z.enum(locales))
    .min(1)
    .default([...locales]),
  actions: z.array(z.enum(actions)).default([...actions]),
  reminder: z.boolean().default(true),
});
export type Policy = z.infer<typeof configSchema>;
export function settings(brand: string): Policy {
  const row = one("SELECT * FROM brand_configs WHERE brand=?", brand);
  const prefs = one("SELECT body FROM brand_rules WHERE brand=?", brand);
  return configSchema.parse({
    brand,
    enabled: row?.enabled !== 0,
    rto: row?.rto ?? 175,
    ...JSON.parse(prefs?.body || "{}"),
  });
}
export function configure(input: unknown) {
  const { brand, enabled, rto, ...prefs } = configSchema.parse(input);
  tx(() => {
    run(
      "INSERT OR REPLACE INTO brand_configs VALUES(?,?,?)",
      brand,
      rto,
      +enabled,
    );
    run(
      "INSERT OR REPLACE INTO brand_rules VALUES(?,?)",
      brand,
      JSON.stringify(prefs),
    );
    run(
      "INSERT INTO audit_logs VALUES(NULL,?,?,?,?)",
      Date.now(),
      "Operator",
      "Brand policy",
      brand,
    );
  });
}
export const safeText = (value: string) =>
  value
    .replace(/(?:\+?91[- .]?)?[6-9](?:[ .-]?\d){9}(?!\d)/g, "[phone]")
    .replace(/\S+@\S+\.\S+/g, "[email]");
export function evidence(value: string) {
  return safeText(value)
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/\b\d{5,}\b/g, "[number]")
    .replace(
      /(?:flat|plot|house|address|street|landmark|near|पता|முகவரி|\b\d+[, ]+\p{L}+ (?:road|lane|street)).*/iu,
      "[address]",
    )
    .slice(0, 220);
}
export function permitted(c: any, k?: string, lang?: string) {
  if (k === "opt-out" || (c.tenant !== "pilot" && c.tenant !== main))
    return true;
  const p = settings(c.brand);
  return (
    (!k || p.actions.some((a) => a === k)) &&
    (!lang || p.languages.some((l) => l === lang))
  );
}
export const experimentSchema = z.object({
  name: z.string().trim().min(3).max(80),
  brand: z.string().max(100),
  reason: z.string().max(80),
  strategy: z.enum([
    "Manual review",
    "Delayed contact",
    "No reminder",
    "Review prepaid",
    "Early escalation",
  ]),
});
export function changeExperiment(t: string, data: any) {
  if (!t) throw Error("Unavailable");
  return tx(() => {
    if (data.id) {
      const status = z.enum(["Paused", "Running", "Ended"]).parse(data.status);
      const changed = run(
        "UPDATE experiments SET status=? WHERE id=? AND tenant=? AND status!='Ended'",
        status,
        data.id,
        t,
      );
      if (!changed.changes) throw Error("Unknown experiment");
    } else {
      const a = experimentSchema.parse(data);
      run(
        "INSERT INTO experiments VALUES(?,?,?,?,?,?,?,?)",
        uid(),
        t,
        a.name,
        a.brand,
        a.reason,
        a.strategy,
        "Running",
        Date.now(),
      );
    }
    run(
      "INSERT INTO audit_logs VALUES(NULL,?,?,?,?)",
      Date.now(),
      "Operator",
      "Experiment",
      data.id || data.name,
    );
  });
}
export function assignment(id: string) {
  return one(
    "SELECT e.name,e.strategy,e.status,x.arm,x.exposed,x.assigned FROM exposures x JOIN experiments e ON x.experiment=e.id WHERE x.cid=?",
    id,
  );
}
export function enroll(c: any) {
  const prior = assignment(c.id);
  if (
    prior ||
    c.closed ||
    c.contact ||
    c.owner !== "Assistant" ||
    !["pilot", main].includes(c.tenant)
  )
    return prior;
  const e = one(
    "SELECT * FROM experiments WHERE tenant=? AND status='Running' AND (brand='' OR brand=?) AND (reason='' OR reason=?) AND (strategy!='Review prepaid' OR ?='COD') ORDER BY created LIMIT 1",
    c.tenant,
    c.brand,
    c.reason,
    c.mode,
  );
  if (!e) return;
  const counts = one(
    "SELECT count(*) n,coalesce(sum(arm='Treatment'),0) t FROM exposures WHERE experiment=? AND brand=? AND reason=?",
    e.id,
    c.brand,
    c.reason,
  );
  const arm = (
    counts.n % 2 === 0 ? randomInt(2) === 1 : counts.t * 2 < counts.n
  )
    ? "Treatment"
    : "Control";
  run(
    "INSERT INTO exposures VALUES(?,?,?,?,?,?,NULL)",
    c.id,
    e.id,
    c.brand,
    c.reason,
    arm,
    Date.now(),
  );
  log(c.id, "Experiment assigned", e.name + " · " + arm);
  return assignment(c.id);
}
export function expose(id: string) {
  if (
    run(
      "UPDATE exposures SET exposed=? WHERE cid=? AND exposed IS NULL",
      Date.now(),
      id,
    ).changes
  )
    log(id, "Policy exposure", assignment(id).arm);
}
export function treatment(id: string) {
  const x = assignment(id);
  return x?.arm === "Treatment" && x.status === "Running" ? x.strategy : "";
}
export const experiments = (t: string) =>
  all(
    "SELECT id,name,brand,reason,strategy,status,created FROM experiments WHERE tenant=? ORDER BY created DESC",
    t,
  );
import { issues, targets } from "./quality.ts";
export function recordReview(id: string, data: any) {
  const review = z
    .object({
      category: z.enum(issues).optional(),
      target: z.enum(targets).optional(),
      expected: z.string().min(2).max(160),
      verdict: z.enum(["Correct", "Incorrect", "Ambiguous"]),
      reason: z.string().min(2).max(180),
    })
    .parse(data);
  if (review.verdict === "Incorrect" && !review.category)
    throw Error("Select an error category");
  const msg = one(
    "SELECT id FROM messages WHERE cid=? AND actor='Customer' ORDER BY id DESC LIMIT 1",
    id,
  );
  if (data.mid !== undefined && data.mid !== (msg?.id ?? null))
    throw Error("Conversation changed");
  const result = one(
    "SELECT stage,json_extract(body,'$.intent') intent FROM conversations JOIN conversation_states ON cid=id WHERE id=?",
    id,
  );
  const row = run(
    "INSERT INTO reviews VALUES(NULL,?,?,?,?,?)",
    id,
    Date.now(),
    review.verdict,
    evidence(review.expected),
    evidence(review.reason),
  );
  run(
    "INSERT INTO review_details VALUES(?,?,?,?,?)",
    row.lastInsertRowid,
    review.category || null,
    msg?.id ?? null,
    [result.intent, result.stage].filter(Boolean).join(" · "),
    review.target || null,
  );
  log(id, "Quality review", review.verdict, undefined, "Operator");
}
