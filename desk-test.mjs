import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const url = process.env.TEST_URL || "http://127.0.0.1:3252";
assert.equal(new URL(url).hostname, "127.0.0.1");
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  await p.locator(".ribbon").waitFor();
  assert.equal(await p.locator(".deadlines button").count(), 3);
  assert.equal(await p.locator(".clockbox .pager4 button").count(), 2);
  const head = p.locator(".inspect h3");
  const before = await head.innerText();
  await p.locator(".intake .pager4 button").last().click();
  assert.notEqual(await head.innerText(), before);
  await p.locator(".peek button").click();
  await p.locator(".peek p").waitFor();
  await p.locator(".intake .pager4 button").first().click();
  assert.equal(await head.innerText(), before);
  assert.equal(await p.locator(".peek p").count(), 0);
  assert.equal(await p.locator(".stepLink").count(), 7);
  await p.locator(".stepLink").first().click();
  await p.locator(".shipmentList").waitFor();
  await p.locator("nav button").first().click();
  const first = p.locator(".compact tbody tr").first();
  await first.focus();
  await first.press("ArrowDown");
  const second = p.locator(".compact tbody tr").nth(1);
  const selected = await second.locator("td b").first().innerText();
  assert.equal(await p.locator(".inspect h3").innerText(), selected);
  const download = p.waitForEvent("download");
  await p.getByText("Export CSV", { exact: true }).click();
  assert.match((await download).suggestedFilename(), /pilot.*csv/);
  await second.press("Enter");
  await p.locator(".guidance").waitFor();
  assert.equal(await p.locator(".chat header h3").innerText(), selected);
  await p.locator("nav button").first().click();
  await p.locator(".inspect").getByText("Evidence", { exact: true }).click();
  const sources = p.getByLabel("Ledger source");
  await sources.selectOption({ index: 1 });
  assert.ok(await p.locator(".entry").count());
  await p.locator("nav button").first().click();
  await p.locator(".global input").fill("no-such-result");
  await p
    .getByText(/No matching cases/)
    .first()
    .waitFor();
  await p.locator(".global input").fill("");
  for (const width of [1440, 1366, 768, 390]) {
    await p.setViewportSize({ width, height: 900 });
    await p.waitForTimeout(320);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
  await p.locator(".top button").first().click();
  await p.locator("nav button").nth(1).click();
  await p.locator(".shipmentList").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Passed keyboard selection, export, case evidence, empty state, SLA categories, mobile navigation and four widths",
  );
} finally {
  await b.close();
}
