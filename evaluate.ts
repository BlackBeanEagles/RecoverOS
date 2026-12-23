import { readFileSync, writeFileSync } from "node:fs";
import { decide, type Context } from "./agent.ts";
const rows = readFileSync("data/sample_conversations.jsonl", "utf8")
  .trim()
  .split("\n")
  .map((x) => JSON.parse(x));
const report: any[] = [];
for (const r of rows) {
  let ctx: Context = {},
    actual = "no_reply",
    calls = 0;
  const service = async (p: string) => /^[1-9]\d{5}$/.test(p);
  for (const turn of r.customer_turns) {
    const d = await decide(
      {
        reason: r.reason_code,
        language: r.language,
        mode: "COD",
        city: r.city,
      },
      ctx,
      turn,
      service,
      Date.UTC(2025, 0, 6),
    );
    ctx = d.a;
    if (d.action) {
      calls++;
      actual = ctx.intent!;
      break;
    }
    actual = ["close_politely", "no_promise", "redirect"].includes(ctx.intent!)
      ? ctx.intent!
      : "unresolved";
  }
  const g = r.gold,
    f = ctx.fields || {},
    fields =
      g.action === "reattempt"
        ? f.slot === g.slot &&
          f.date ===
            new Date(Date.UTC(2025, 0, 6 + g.day_offset))
              .toISOString()
              .slice(0, 10)
        : g.action === "address_update"
          ? ["line1", "pincode", "landmark"].every((k) => f[k] === g[k]) &&
            (!g.must_reject_pincode || !!ctx.invalid)
          : null;
  report.push({
    id: r.conversation_id,
    expected: g.action,
    actual,
    intent: (ctx.intent || "no_reply") === g.action,
    language: ctx.lang ? ctx.lang === r.language : null,
    fields,
    unauthorized: calls > 0 && actual !== g.action,
  });
}
const score = (a: any[], key: string) => {
  let b = a.filter((x) => x[key] !== null);
  return b.filter((x) => x[key]).length + "/" + b.length;
};
const summary = {
  actions:
    report.filter((x) => x.actual === x.expected).length + "/" + rows.length,
  intent: score(report, "intent"),
  language: score(report, "language"),
  address: score(
    report.filter((x) => x.expected === "address_update"),
    "fields",
  ),
  dateSlot: score(
    report.filter((x) => x.expected === "reattempt"),
    "fields",
  ),
  unauthorized: report.filter((x) => x.unauthorized).length,
  byAction: [...new Set(report.map((x) => x.expected))].map((k) => {
    const tp = report.filter((x) => x.expected === k && x.actual === k).length;
    return {
      action: k,
      precision: tp + "/" + report.filter((x) => x.actual === k).length,
      recall: tp + "/" + report.filter((x) => x.expected === k).length,
    };
  }),
  failures: report.filter(
    (x) =>
      x.actual !== x.expected || x.fields === false || x.language === false,
  ),
};
console.log(JSON.stringify(summary).slice(0, 1550));
writeFileSync(
  process.env.REPLAY_REPORT || "evaluation-current.json",
  JSON.stringify(summary, null, 2),
);
