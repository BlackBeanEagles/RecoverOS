import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
process.env.APP_SECRET = randomUUID();
process.env.DB_PATH = ":memory:";
delete process.env.TMS_API_KEY;
delete process.env.LOCAL_MODEL;
delete process.env.SEMANTIC_AI;
const { tenant, ingest, get, one, run } = await import("./db.ts");
const { turn, start, lock, refresh, followup, state } =
  await import("./workflow.ts");
const { assignment, changeExperiment } = await import("./policies.ts");
const { day, eligible } = await import("./agent.ts");
const { api } = await import("./tms.ts");
const t = tenant(randomUUID());
run("INSERT INTO tenants VALUES('pilot',NULL)");
const event = {
  awb: "AWB-RECOVER-1042",
  ndr_id: "evt",
  attempted_at: new Date().toISOString(),
  brand: "Example",
  payment_mode: "COD",
  customer: { preferred_language: "en" },
  reason_code: "CUSTOMER_NOT_REACHABLE",
};
const id = ingest(t, event);
assert.equal(id, ingest(t, event));
start(id);
let service: any = { status: "NDR", payment_mode: "COD" },
  writes = 0;
globalThis.fetch = async (url, opts) => {
  if (opts?.method === "POST") {
    writes++;
    assert.ok((opts.headers as any)["Idempotency-Key"]);
    service.next_attempt = JSON.parse(String(opts.body));
    throw Error("Lost acknowledgement");
  }
  return Response.json(service);
};
const when = eligible(day(1)) ? "tomorrow" : "day after tomorrow";
await turn(id, "I was not at home. Please deliver " + when + " evening.");
assert.equal(state(id).fields?.slot, "evening");
assert.equal(writes, 0);
await Promise.all([1, 2].map(() => lock(id, () => turn(id, "Yes"))));
assert.equal(writes, 1);
assert.equal(get(id).stage, "Monitoring");
service.status = "DELIVERED";
await refresh(id);
assert.equal(get(id).stage, "Delivered");
assert.ok(
  one("SELECT 1 FROM shipment_timeline WHERE cid=? AND stage='Delivered'", id),
);
changeExperiment("pilot", {
  name: "Reminder timing",
  strategy: "No reminder",
  brand: "",
  reason: "",
});
const cases = ["a", "b"].map((awb) =>
  ingest("pilot", { ...event, awb, ndr_id: awb }),
);
for (const cid of cases) {
  start(cid);
  assert.equal(assignment(cid).exposed, null);
  followup(cid, Date.now() + 1850000);
  assert.ok(assignment(cid).exposed);
  assert.equal(get(cid).reminded, assignment(cid).arm === "Treatment" ? 0 : 1);
}
const dispute = ingest("pilot", { ...event, awb: "D", ndr_id: "D" });
start(dispute);
await turn(dispute, "Agent ne call nahi kiya");
assert.equal(get(dispute).owner, "Ops");
assert.equal(assignment(dispute).exposed, null);
const { write } = await import("./tms.ts");
let submitted = 0;
const mismatch = await write(
  t,
  event.awb,
  "reattempt",
  { date: day(1), slot: "morning" },
  "readback",
  () => {},
  async (_t, _path, payload) => {
    if (payload) {
      submitted++;
      return {};
    }
    return { next_attempt: { date: day(1), slot: "evening" } };
  },
);
assert.equal(mismatch.state, "Conflict");
assert.equal(submitted, 1);
const { progression, rescued } = await import("./app/metrics.ts");
const outcome: any = {
  stage: "Delivered",
  contact: 1,
  reply: 2,
  actionable: 1,
  confirmed: 1,
  acknowledged: 1,
  accepted: 1,
  verifiedAt: 4,
  deliveredAt: 5,
};
assert.deepEqual(
  progression([
    outcome,
    { ...outcome, confirmed: 0 },
    { ...outcome, accepted: 0 },
    { ...outcome, reply: 0 },
  ]),
  [4, 4, 3, 3, 2, 2, 1],
);
assert(!rescued({ ...outcome, deliveredAt: 3 }));
assert(!rescued({ ...outcome, stage: "Monitoring" }));
const { operator } = await import("./workflow.ts");
const uncertain = ingest(t, {
  ...event,
  awb: "QA-UNCERTAIN",
  ndr_id: "qa-uncertain",
});
start(uncertain);
const sequence: string[] = [];
const keys = new Set<string>();
let restored = false;
let booking: any;
globalThis.fetch = async (_url, opts) => {
  const post = opts?.method === "POST";
  sequence.push(post ? "POST" : "GET");
  if (post) keys.add((opts?.headers as any)["Idempotency-Key"]);
  if (!restored) return new Response("{}", { status: post ? 500 : 400 });
  if (post) booking = JSON.parse(String(opts?.body));
  return Response.json({
    status: "NDR",
    payment_mode: "COD",
    next_attempt: booking,
  });
};
await turn(uncertain, when + " evening");
await turn(uncertain, "Yes");
assert.equal(get(uncertain).stage, "Verification");
restored = true;
await operator(uncertain, "reconcile", "");
assert.deepEqual(sequence, ["POST", "GET", "GET", "POST", "GET"]);
assert.equal(keys.size, 1);
assert.equal(get(uncertain).stage, "Monitoring");
await assert.rejects(operator(uncertain, "reconcile", ""));
assert.equal(
  (
    await write(
      t,
      "blocked",
      "reattempt",
      {},
      "stable",
      () => {},
      async () => ({ status: "NDR" }),
      true,
      () => false,
    )
  ).state,
  "Conflict",
);
console.log(
  "Operator reconciliation, stable key, retry guard and stale click passed",
);
let attempts = 0;
globalThis.fetch = async () =>
  ++attempts === 1
    ? new Response("", { status: 429, headers: { "Retry-After": "1" } })
    : Response.json({ ok: true });
const before = Date.now();
assert.equal((await api(t, "/test", {}, "stable")).ok, true);
assert.ok(Date.now() - before >= 990);
assert.equal(attempts, 2);
console.log(
  "Passed duplicate event, lost acknowledgement, concurrent confirmations, monitoring to delivery, exposure timing, dispute and write throttle",
);
