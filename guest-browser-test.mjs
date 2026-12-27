import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { resolve, sep } from "node:path";
import { day, eligible } from "./agent.ts";
const remote = process.argv[2];
let server;
let url = remote;
if (remote) assert.equal(remote, "https://recoveros-eta.vercel.app");
else {
  Object.assign(process.env, {
    APP_SECRET: randomUUID(),
    OPS_PASSWORD: randomUUID(),
    BLOB_READ_WRITE_TOKEN: "fixture",
    RECOVER_CLOUD: "1",
    TMS_API_KEY: "must-not-be-used",
  });
  const route = (await import("./model/handler.mjs")).default;
  server = createServer((req, res) => {
    if (req.url.startsWith("/api/")) return route(req, res);
    const path = new URL(req.url, "http://localhost").pathname;
    const file = resolve("out", "." + (path === "/" ? "/index.html" : path));
    try {
      assert.ok(file.startsWith(resolve("out") + sep));
      const content = readFileSync(file);
      res.setHeader(
        "Content-Type",
        path.endsWith(".js")
          ? "text/javascript"
          : path.endsWith(".css")
            ? "text/css"
            : path.endsWith(".svg")
              ? "image/svg+xml"
              : "text/html",
      );
      res.end(content);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  url = "http://127.0.0.1:" + server.address().port;
}
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (
      r.url().includes("/api/") &&
      (r.status() !== 200 || !r.url().endsWith("/api/judge"))
    )
      errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  await p.goto(url);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const wait = (text) =>
    p.getByText(text, { exact: true }).first().waitFor({ timeout: 20000 });
  await wait("Interactive demo");
  await p.screenshot({ path: "storage/judge-dashboard.png" });
  await click("Try a conversation →");
  const input = p.getByPlaceholder("Type a message…");
  await input.waitFor();
  const send = async (text) => {
    await input.fill(text);
    await click("Send");
    await p
      .locator(".bubble.Customer")
      .filter({ hasText: text })
      .first()
      .waitFor();
  };
  await send(day(eligible(day(1)) ? 1 : 2) + " evening");
  await p
    .getByText(/Please confirm these details/)
    .first()
    .waitFor();
  await send("Yes");
  await p.getByText(/Conversation closed/).waitFor();
  await p.reload();
  await wait("Interactive demo");
  await Promise.all([p.waitForEvent("load"), click("Reset demo")]);
  await wait("Interactive demo");
  await click("Try a conversation →");
  await click("Take over");
  await click("Resume AI");
  await send("STOP");
  await p.getByText(/Conversation closed/).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "storage/judge-mobile.png" });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS signed-out dashboard, proposal, confirmation, reset, takeover, resume, STOP, mobile width",
  );
} finally {
  await browser.close();
  server?.close();
}
