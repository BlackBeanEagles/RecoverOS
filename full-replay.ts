import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
process.env.DB_PATH = ":memory:";
process.env.APP_SECRET = randomBytes(32).toString("hex");
delete process.env.LOCAL_MODEL;
delete process.env.TMS_API_KEY;
Date.now = () => Date.UTC(2025, 0, 6, 5);
const { tenant, ingest, one, get, all } = await import("./db.ts");
const { start, turn, followup } = await import("./workflow.ts");
const { api } = await import("./tms.ts");
let shipment: any = {},
  writes = 0;
const requests: string[] = [];
globalThis.fetch = async (url, opts) => {
  if (String(url).includes("/pincodes/"))
    return Response.json({ valid: true, serviceable: true });
  if (opts?.method === "POST") {
    writes++;
    const p = JSON.parse(String(opts.body));
    switch (String(url).split("/").pop()) {
      case "address":
        shipment.address = p;
        break;
      case "payment-mode":
        shipment.payment_mode = "PREPAID_PENDING";
        break;
      case "rto":
        shipment.status = "RTO";
        break;
      case "opt-out":
        shipment.opted_out = true;
        break;
      case "reattempt":
        shipment.next_attempt = p;
        break;
    }
    if (writes === 1 && requests.length % 5 === 0)
      return new Response("", { status: 500 });
  }
  return Response.json(shipment);
};
const failures: string[] = [];
let duplicate = 0,
  verified = 0,
  handovers = 0,
  stops = 0,
  submitted = 0;
for (const r of readFileSync("data/sample_conversations.jsonl", "utf8")
  .trim()
  .split("\n")
  .map((s) => JSON.parse(s))) {
  const t = tenant("fixture-" + r.conversation_id);
  shipment = { status: "NDR", payment_mode: "COD", opted_out: false };
  writes = 0;
  const id = ingest(t, {
    awb: r.conversation_id,
    ndr_id: r.conversation_id,
    attempted_at: new Date(Date.now()).toISOString(),
    reason_code: r.reason_code,
    brand: r.brand,
    customer: { preferred_language: r.language },
    address: { city: r.city },
    payment_mode: "COD",
  });
  start(id);
  for (const turnText of r.customer_turns) await turn(id, turnText);
  if (!r.customer_turns.length) {
    followup(id, Date.now() + 1800001);
    followup(id, Date.now() + 3600001);
  }
  const a = one("SELECT * FROM recovery_actions WHERE cid=?", id);
  const expected = (
    {
      reattempt: "reattempt",
      address_update: "address",
      rto: "rto",
      opt_out: "opt-out",
      prepaid: "payment-mode",
    } as Record<string, string>
  )[r.gold.action];
  if (expected) submitted++;
  if (a?.state === "Verified") verified++;
  if (get(id).stage === "Human") handovers++;
  if (shipment.opted_out && !(await turn(id, "hello")).length) stops++;
  if (writes > 1) duplicate++;
  if (
    a?.kind !== expected ||
    (expected && a?.state !== "Verified") ||
    (!r.customer_turns.length &&
      (get(id).stage !== "Human" ||
        all("SELECT * FROM messages WHERE cid=?", id).length !== 2))
  )
    failures.push(r.conversation_id);
  requests.push(id);
}
let retried = 0;
globalThis.fetch = async () =>
  ++retried === 1
    ? new Response("", { status: 429, headers: { "Retry-After": "1" } })
    : retried === 2
      ? new Response("", { status: 500 })
      : Response.json({ ok: true });
const ok = await api(tenant("rate-fixture"), "/ndr");
if (!ok.ok || retried !== 3) throw Error("Read retry failed");
const report = {
  adapter:
    "In-memory TMS fixture, lost first responses on every fifth dialogue with a write",
  conversations: requests.length,
  submitted,
  verified,
  duplicate,
  handovers,
  stops,
  costPerConversation: null,
  failures,
};
writeFileSync(
  process.env.WORKFLOW_REPORT || "workflow-current.json",
  JSON.stringify(report, null, 2),
);
console.log(report);
if (failures.length || duplicate) process.exitCode = 1;
