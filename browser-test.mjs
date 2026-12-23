import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(process.env.TEST_URL || "http://127.0.0.1:3210");
  await p.waitForSelector("tbody tr", { timeout: 10000 });
  await p.waitForTimeout(1250);
  await p.screenshot({ path: "overview.png" });
  const nav = async (i) => {
    await p.locator("nav button").nth(i).click();
    await p.waitForTimeout(160);
  };
  for (let i = 0; i < 16; i++) {
    await nav(i);
    console.log(i, await p.locator("h1").first().innerText());
  }
  await nav(2);
  await p
    .getByText("Start conversation", { exact: true })
    .click({ timeout: 5000 });
  await p.locator(".bubble").first().waitFor();
  await p.locator(".chat button[aria-label=Send]:enabled").waitFor();
  await p.locator(".chat input").fill("What is the cricket score today?");
  await p.locator(".chat input").press("Enter");
  await p.locator(".bubble").nth(2).waitFor({ timeout: 20000 });
  await p.getByText("Take over", { exact: true }).click();
  await p.getByText("Resume AI", { exact: true }).waitFor({ timeout: 5000 });
  await p.screenshot({ path: "queue.png" });
  await p.getByText("Resume AI", { exact: true }).click();
  await p.getByText("Take over", { exact: true }).waitFor();
  const customer = await b.newPage();
  const link = await p.locator(".chat a").getAttribute("href");
  await customer.goto(new URL(link, p.url()).href);
  await customer.locator("article").nth(2).waitFor({ timeout: 6000 });
  await customer.fill("input", "STOP");
  await customer.locator("button").click();
  await customer.getByText("Conversation closed.").waitFor({ timeout: 6000 });
  await nav(0);
  await p.setViewportSize({ width: 390, height: 840 });
  await p.waitForTimeout(800);
  console.log(
    "Mobile width",
    await p.evaluate(() => document.documentElement.scrollWidth),
  );
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
