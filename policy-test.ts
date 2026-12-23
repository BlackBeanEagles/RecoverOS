import assert from "node:assert/strict";
process.env.DB_PATH = ":memory:";
delete process.env.TMS_API_KEY;
const { run, get, ingest, one } = await import("./db.ts");
const { configure, changeExperiment, assignment, settings, recordReview } =
  await import("./policies.ts");
const { start, turn, followup, operator } = await import("./workflow.ts");
run("INSERT INTO tenants VALUES('pilot',NULL)");
let index = 0;
const sample = () =>
  ingest("pilot", {
    awb: "CASE" + ++index,
    ndr_id: "N" + index,
    attempted_at: new Date().toISOString(),
    reason_code: "CUSTOMER_NOT_REACHABLE",
    brand: "Qa",
    payment_mode: "COD",
    customer: { preferred_language: "en" },
  });
const p = settings("Qa");
configure({ ...p, actions: [] });
let id = sample();
start(id);
assert.equal(get(id).owner, "Ops");
await assert.rejects(operator(id, "propose", "return to sender"));
await turn(id, "STOP");
assert.equal(get(id).stage, "Opted out");
configure({ ...p, tone: "Warm", reminder: false });
id = sample();
assert.match(start(id)[0].text, /Hi!/);
followup(id, Date.now() + 1900000);
assert.equal(get(id).owner, "Ops");
configure(p);
const correction = sample();
start(correction);
await turn(correction, "Flat 8, Park Road, near The mall, PIN 12345");
const latestFlag = () =>
  one(
    "SELECT flag FROM decisions WHERE cid=? ORDER BY id DESC LIMIT 1",
    correction,
  ).flag;
assert.equal(latestFlag(), "Invalid PIN");
await turn(correction, "411021");
assert.equal(latestFlag(), "");
changeExperiment("pilot", {
  name: "Holdout",
  strategy: "Manual review",
  brand: "Qa",
  reason: "",
});
const ids = [sample(), sample()];
ids.forEach(start);
assert.notEqual(assignment(ids[0]).arm, assignment(ids[1]).arm);
for (const cid of ids) {
  assert.ok(assignment(cid).exposed);
  assert.equal(
    get(cid).owner,
    assignment(cid).arm === "Treatment" ? "Ops" : "Assistant",
  );
}
const auto = ids.find((i) => get(i).owner === "Assistant")!;
await turn(auto, "Nobody called me");
assert.equal(get(auto).owner, "Ops");
recordReview(auto, {
  verdict: "Correct",
  expected: "Escalate",
  reason: "Dispute",
});
assert.equal(one("SELECT verdict FROM reviews").verdict, "Correct");
console.log(
  "Brand controls, STOP, manual routing, dispute, reviews and stratified assignment passed",
);
