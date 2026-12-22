import { build } from "esbuild";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
mkdirSync("storage", { recursive: true });
process.env.RECOVER_CLOUD = "1";
process.env.APP_SECRET = randomUUID();
process.env.OPS_PASSWORD = randomUUID();
process.env.BLOB_READ_WRITE_TOKEN = "test";
delete process.env.TMS_API_KEY;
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
 export async function get(){return bytes?{statusCode:200,headers:new Headers({'content-encoding':'br'}),blob:{etag:'W/'+etag},stream:new Response(bytes).body}:null}
 export async function put(name,b,o){if(bytes&&o.ifMatch!==String(etag))throw Error('Conflict');bytes=Buffer.from(b);return {etag:String(++etag)}}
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
  const res = await call("overview");
  assert.equal(res.status, 200);
  const r = await res.json();
  if (r.cases.length) {
    const id = r.cases[0].id;
    assert.equal((await call("case?id=" + id, { op: "start" })).status, 200);
    const chat = await (await call("chat", { id })).json();
    assert.equal(chat.messages.length, 1);
  }
  console.log("Private snapshot fixture passed", r.cases.length);
} finally {
  server.close();
}
