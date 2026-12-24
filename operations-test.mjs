import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const origin = process.env.TEST_URL || "http://127.0.0.1:3210";
assert.equal(new URL(origin).hostname, "127.0.0.1");
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(origin);
  const click = async (text) =>
    p.getByText(text, { exact: true }).first().click();
  const nav = async (text) =>
    p.locator("nav button").filter({ hasText: text }).click();
  const post = async (label, target) => {
    const [r] = await Promise.all([
      p.waitForResponse(
        (r) =>
          r.url().includes("/api/" + target) && r.request().method() === "POST",
      ),
      click(label),
    ]);
    assert.equal(r.status(), 200);
    await p
      .locator(".notice")
      .filter({ hasText: "Saved successfully" })
      .waitFor();
  };
  await p.locator(".kpis").waitFor();
  await p.selectOption('select[aria-label="Trend metric"]', "sla");
  await click("Review SLA queue");
  await p.locator(".shipmentList").waitFor();
  await p.fill("input[name=name]", "Deadline");
  await click("Save filters");
  await click("Clear filters");
  await click("Deadline");
  await p.getByText(/segment · At risk/).waitFor();
  await nav("Experiment lab");
  await p.fill("input[name=name]", "Chrome QA");
  await post("Start experiment", "experiment");
  await post("Pause", "experiment");
  await post("Resume", "experiment");
  await post("End", "experiment");
  await nav("Brand policies");
  await p.locator("select[name=tone]").first().selectOption("Warm");
  await post("Save policy", "brand");
  await nav("Conversations");
  await p.locator(".global input").fill("DLVSAMPLE100105");
  await p.locator(".review summary").click();
  await p.fill("[name=expected]", "Acknowledge opt-out");
  await p.fill("[name=reason]", "Customer requested STOP");
  await p.locator("select[name=target]").selectOption("opt_out");
  await click("Record review");
  await p.getByText(/Quality review \(1\)/).waitFor();
  await click("Replay intent");
  await p.getByText(/Matched · opt_out/).waitFor();
  await nav("AI quality");
  await p.locator(".monitor").filter({ hasText: "DLVSAMPLE100105" }).click();
  await p.locator(".ledger").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Passed SLA drill, saved filters, lifecycle, policy save, review and ledger drill",
  );
} finally {
  await b.close();
}
