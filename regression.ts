import assert from "node:assert/strict";
import { decide, day, type Context } from "./agent.ts";
const now = Date.UTC(2026, 0, 5, 6);
const ask = (msg: string, ctx: Context = {}) =>
  decide(
    {
      mode: "COD",
      language: "en",
      reason: "CUSTOMER_NOT_REACHABLE",
      city: "Pune",
    },
    ctx,
    msg,
    async (p) => p !== "999999",
    now,
  );
const example = await ask("Bhai, office mein tha. Parso shaam bhej dena.");
assert.equal(example.a.fields?.date, day(2, now));
assert.equal(example.a.fields?.slot, "evening");
assert.equal((await ask("return")).a.proposal, "rto");
for (const phrase of [
  "Don't deliver tomorrow morning",
  "not evening",
  "kal mat bhejna",
  "cancel but deliver in the morning",
  "அனுப்ப வேண்டாம்",
]) {
  const withdrawn = await ask(phrase, example.a);
  assert(!withdrawn.action && !withdrawn.a.ready, phrase);
  assert(!(await ask("yes", withdrawn.a)).action, phrase);
}
for (const msg of [
  "maybe tomorrow evening",
  "Friday morning",
  "perhaps tomorrow",
  "02/03/2027 evening",
]) {
  const t = await ask(msg, example.a);
  assert(!t.a.ready && !t.action, msg);
  assert(!(await ask("yes", t.a)).action, msg);
}
for (const msg of [
  "STOP please",
  "STOP, now",
  "don't contact me",
  "stop messaging me",
])
  assert.equal((await ask(msg, example.a)).action, "opt-out");
const next = await ask("I don't want to cancel. Please deliver tomorrow.");
assert.equal(next.a.fields?.date, day(1, now));
const later = await ask("Kal nahi, parso bhejna.", next.a);
assert.equal(later.a.fields?.date, day(2, now));
const evening = await ask("evening", later.a);
assert(evening.a.ready);
const tamil = await ask("Speak in Tamil now.", evening.a);
assert.equal(tamil.a.lang, "ta");
assert.match(tamil.text, /[஀-௿]/);
assert.equal((await ask("ஆம்", tamil.a)).action, "reattempt");
const changed = await ask("Actually, I changed my mind.", evening.a);
assert(!(await ask("yes", changed.a)).action);
const address = await ask("Flat 7, Forest Road, near Rose School, 411021");
assert(address.a.ready);
const retract = await ask("I gave the wrong PIN earlier.", address.a);
assert(!retract.a.fields?.pincode);
assert(!(await ask("yes", retract.a)).action);
const invalid = await ask("999999", retract.a);
assert(!invalid.a.ready);
const valid = await ask("411022", invalid.a);
assert.equal(valid.a.fields?.landmark, "Rose School");
assert.equal((await ask("Yes", valid.a)).action, "address");
assert.equal(
  (await ask("Cash nahi hai, online payment karna hai.")).action,
  "payment-mode",
);
assert(!(await ask("I already paid online")).action);
assert(!(await ask("I never ordered this.")).action);
assert(!(await ask("cancel and deliver tomorrow")).action);
assert.equal((await ask("STOP", evening.a)).action, "opt-out");
console.log(
  "Independent mixed-language, correction, conflicting instruction and consent checks passed",
);
