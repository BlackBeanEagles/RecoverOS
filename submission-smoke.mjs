import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { day, eligible } from "./agent.ts";
const origin = new URL(process.argv[2]).origin;
if (
  !/^https:\/\/recoveros(?:-[a-z0-9-]+)?\.vercel\.app$|^http:\/\/127\.0\.0\.1:\d+$/.test(
    origin,
  )
)
  throw Error("Expected RecoverOS or loopback");
const base = "https://d2fx6o52qv8n2b.cloudfront.net/v1";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let key = "";
async function sandbox(path, payload) {
  const headers = {
    "Content-Type": "application/json",
    "Idempotency-Key": randomUUID(),
  };
  if (key) headers.Authorization = "Bearer " + key;
  for (let i = 0; i < 5; i++) {
    const r = await fetch(base + path, {
      headers,
      method: payload ? "POST" : "GET",
      body: JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (r.ok) return r.json();
    if (r.status < 500 && r.status !== 429)
      throw Error("sandbox status " + r.status);
    await wait(
      Math.max(600 * 2 ** i, 1000 * Number(r.headers.get("retry-after") || 0)),
    );
  }
  throw Error("sandbox unavailable");
}
const headers = { "Content-Type": "application/json" };
if (process.env.PREVIEW_ACCESS && origin === process.env.QA_ORIGIN)
  headers["x-vercel-protection-bypass"] = process.env.PREVIEW_ACCESS;
async function post(path, data) {
  const r = await fetch(origin + "/api/eval/conversations" + path, {
    method: "POST",
    headers,
    body: JSON.stringify(data),
    redirect: "manual",
    signal: AbortSignal.timeout(105000),
  });
  assert.equal(r.status, 200, "Eval HTTP " + r.status);
  assert.match(r.headers.get("content-type"), /application\/json/);
  const body = await r.json();
  assert.deepEqual(
    Object.keys(body).sort(),
    path ? ["messages"] : ["conversation_id", "messages"],
  );
  assert(Array.isArray(body.messages));
  for (const m of body.messages) {
    assert.deepEqual(Object.keys(m), ["text"]);
    assert(typeof m.text === "string" && m.text.trim());
    assert(!m.text.includes(key));
  }
  return body;
}
key = (
  await sandbox("/sandbox/tenants", {
    name: "RecoverOS submission QA " + randomUUID(),
  })
).api_key;
assert(key);
const { awb } = await sandbox("/sandbox/ndr", {
  reason_code: "CUSTOMER_NOT_REACHABLE",
  language: "en",
  customer_name: "QA",
});
const start = await post("", { awb, tms_api_key: key });
assert(
  start.messages.length &&
    typeof start.conversation_id === "string" &&
    start.conversation_id.length > 0,
);
const send = async (text) =>
  (await post("/" + start.conversation_id + "/messages", { text })).messages;
const read = () => sandbox("/shipments/" + encodeURIComponent(awb));
const date = day(eligible(day(1)) ? 1 : 2);
assert((await send(date + " evening")).length);
assert(!(await read()).next_attempt);
console.log("PASS start, message schemas, no premature booking");
await send("Yes");
await send("Yes");
const s = await read();
assert.equal(s.next_attempt?.date, date);
assert.equal(s.next_attempt?.slot, "evening");
assert.equal(
  s.timeline.filter((x) => x.event === "REATTEMPT_SCHEDULED").length,
  1,
);
console.log(
  "PASS cross-request state and exactly one booking after repeated confirmation",
);
await send("STOP");
assert((await read()).opted_out);
assert.equal((await send("hello")).length, 0);
console.log("PASS TMS opt-out and suppression", origin);
