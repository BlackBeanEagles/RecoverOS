import { build } from "esbuild";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
mkdirSync("storage", { recursive: true });
process.env.VERCEL_ENV = "preview";
process.env.VERCEL_DEPLOYMENT_ID = "isolated";
process.env.RECOVER_CLOUD = "1";
process.env.APP_SECRET = randomUUID();
process.env.OPS_PASSWORD = randomUUID();
process.env.BLOB_READ_WRITE_TOKEN = "test";
process.env.TMS_API_KEY = "must-never-be-used";
delete process.env.PREVIEW_TMS_API_KEY;
process.env.ENABLE_EVAL = "0";
await build({
  entryPoints: ["cloud.ts"],
  outfile: "storage/cloud-test.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  plugins: [
    {
      name: "mock",
      setup(b) {
        b.onResolve({ filter: /^@vercel\/blob$/ }, () => ({
          path: "fixture",
          namespace: "mock",
        }));
        b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          contents: `
 let bytes=null,etag=0
 export async function get(name){if(bytes&&globalThis.expireFixture){bytes.writeDoubleBE(Date.now()-100,0);globalThis.expireFixture=false;etag++}if(name!=="recoveros/preview/isolated.sqlite.gz")throw Error("Namespace");return bytes?{statusCode:200,headers:new Headers({'content-encoding':'br'}),blob:{etag:'W/'+etag},stream:new Response(bytes).body}:null}
 export async function put(name,b,o){if(globalThis.conflictFixture){globalThis.conflictFixture=false;etag++;throw Error('competing writer')}if(name!=="recoveros/preview/isolated.sqlite.gz")throw Error("Namespace");if(bytes&&o.ifMatch!==String(etag))throw Error('Conflict');bytes=Buffer.from(b);return {etag:String(++etag)}}
 `,
        }));
      },
    },
  ],
});
const route = (await import("./storage/cloud-test.mjs")).default;
const server = createServer(route);
server.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
try {
  const call = (path, data) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      headers: {
        Authorization:
          "Basic " +
          Buffer.from("ops:" + process.env.OPS_PASSWORD).toString("base64"),
        "Content-Type": "application/json",
      },
      method: data ? "POST" : "GET",
      body: JSON.stringify(data),
    });
  const base = "http://127.0.0.1:" + server.address().port;
  assert.equal((await fetch(base + "/api/overview")).status, 401);
  assert.equal((await fetch(base + "/api/tick")).status, 403);
  assert.equal(
    (await fetch(base + "/hooks/wrong", { method: "POST" })).status,
    401,
  );
  assert.equal((await call("chat/history", { id: randomUUID() })).status, 404);
  assert.equal(
    (await fetch(base + "/api/eval/conversations", { method: "POST" })).status,
    401,
  );
  assert.equal(
    (
      await fetch(base + "/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://invalid.example",
        },
        body: "{}",
      })
    ).status,
    403,
  );
  assert.equal(
    (await fetch(base + "/api/chat", { method: "POST", body: "{}" })).status,
    415,
  );
  const demo = (body) =>
    fetch(base + "/api/judge", {
      headers: { "Content-Type": "application/json" },
      method: "POST",
      body: JSON.stringify(body),
    });
  const first = await (await demo({ route: "overview" })).json();
  assert.equal(first.payload.cases.length, 20);
  assert.equal(first.payload.live, false);
  const idDemo = first.payload.cases.find((c) => c.awb === "DEMO-1001").id;
  const replyDemo = await (
    await demo({
      route: "case",
      id: idDemo,
      state: first.state,
      data: { op: "reply", text: "STOP" },
    })
  ).json();
  const savedDemo = await (
    await demo({ route: "overview", state: replyDemo.state })
  ).json();
  assert.equal(
    savedDemo.payload.cases.find((c) => c.id === idDemo).stage,
    "Opted out",
  );
  const other = await (await demo({ route: "overview" })).json();
  assert.equal(
    (await demo({ route: "case", state: other.state, id: idDemo })).status,
    404,
  );
  assert.equal(
    (await demo({ route: "overview", state: "bad" + first.state })).status,
    400,
  );
  for (const route of [
    "sync",
    "tick",
    "eval/conversations",
    "../sync",
    "unlock",
    "chat",
  ])
    assert.equal((await demo({ route, state: first.state })).status, 403);
  console.log(
    "Guest isolation, STOP, tamper rejection and blocked routes passed",
  );
  const login = await fetch(base + "/api/unlock", {
    redirect: "manual",
    headers: {
      Authorization:
        "Basic " +
        Buffer.from("ops:" + process.env.OPS_PASSWORD).toString("base64"),
    },
  });
  assert.equal(login.status, 302);
  const session = login.headers.get("set-cookie");
  assert.match(session, /Secure; HttpOnly; SameSite=Strict/);
  const cookie = session.split(";")[0];
  assert.equal(
    (await fetch(base + "/api/overview", { headers: { cookie: cookie + "0" } }))
      .status,
    401,
  );
  assert.equal(
    (await fetch(base + "/api/overview", { headers: { cookie } })).status,
    200,
  );
  const res = await call("overview");
  assert.equal(res.status, 200);
  const r = await res.json();
  assert.equal(r.poll, false);
  assert.equal(
    (await (await call("overview?source=live")).json()).cases.length,
    0,
  );
  if (r.cases.length) {
    const id = r.cases[0].id;
    globalThis.expireFixture = true;
    globalThis.conflictFixture = true;
    assert.equal((await call("case?id=" + id, { op: "start" })).status, 200);
    assert.equal(globalThis.expireFixture, false);
    assert.equal(globalThis.conflictFixture, false);
    const chat = await (await call("chat", { id })).json();
    assert.equal(chat.messages.length, 1);
    assert.equal((await call("case?source=live&id=" + id)).status, 404);
    assert.equal(
      (await call("chat/history", { id, text: "STOP" })).status,
      400,
    );
    assert.equal(
      (
        await call("chat", {
          id,
          text: "Mobile 98765 43210 and user@example.com",
        })
      ).status,
      200,
    );
    const stored = await (await call("chat/history", { id })).text();
    assert.doesNotMatch(stored, /98765|user@example/);
    assert.match(stored, /\[phone\]/);
    assert.equal(
      (
        await call("case?id=" + id, {
          op: "review",
          expected: "Check",
          verdict: "Ambiguous",
          reason: "Context missing",
        })
      ).status,
      200,
    );
    const detail = await (await call("case?id=" + id)).json();
    assert.equal(detail.reviews[0].verdict, "Ambiguous");
  }
  console.log("Private snapshot fixture passed", r.cases.length);
} finally {
  server.close();
}
