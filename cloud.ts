import { get, put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import type { IncomingMessage, ServerResponse } from "node:http";
import { db, reopen, seed } from "./db.ts";
import { handler } from "./server.ts";
import { tick } from "./workflow.ts";

// A single compressed private snapshot for a small challenge tenant.
// The first eight bytes hold a bounded writer lease. Commit against its exact ETag.
const name = "recoveros/v1.sqlite.gz";
type Snapshot = { bytes: Buffer; etag?: string };
async function read(): Promise<Snapshot> {
  const r = await get(name, { access: "private", useCache: false });
  if (!r) return { bytes: Buffer.alloc(8) };
  if (r.statusCode !== 200) throw Error("Snapshot unavailable");
  return {
    bytes: Buffer.from(await new Response(r.stream).arrayBuffer()),
    etag: r.blob.etag,
  };
}
async function persist(bytes: Buffer, etag?: string) {
  const r = await put(name, bytes, {
    access: "private",
    allowOverwrite: !!etag,
    ifMatch: etag,
    addRandomSuffix: false,
    contentType: "application/octet-stream",
  });
  return r.etag;
}
let queue = Promise.resolve();
async function serve(req: IncomingMessage, res: ServerResponse) {
  const path = new URL(req.url!, "https://localhost").pathname;
  const cfg = process.env;
  if (!cfg.BLOB_READ_WRITE_TOKEN || !cfg.APP_SECRET || !cfg.OPS_PASSWORD)
    throw Error("Configure deployment");
  const remote =
    path.startsWith("/api/eval/") ||
    path === "/api/chat" ||
    path.startsWith("/hooks/") ||
    path === "/api/tick";
  if (
    !remote &&
    req.headers.authorization !==
      "Basic " + Buffer.from("ops:" + cfg.OPS_PASSWORD).toString("base64")
  ) {
    res.writeHead(401, {
      "WWW-Authenticate": 'Basic realm="RecoverOS"',
      "Cache-Control": "no-store",
    });
    res.end();
    return;
  }
  if (
    path === "/api/tick" &&
    (!cfg.CRON_SECRET ||
      req.headers.authorization !== "Bearer " + cfg.CRON_SECRET)
  ) {
    res.writeHead(403);
    res.end();
    return;
  }
  let snap = await read();
  const write = req.method === "POST" || path === "/api/tick" || !snap.etag;
  if (write) {
    for (let i = 0; ; i++) {
      if (snap.bytes.readDoubleBE(0) < Date.now()) {
        const leased = Buffer.from(snap.bytes);
        leased.writeDoubleBE(Date.now() + 125000, 0);
        try {
          snap.etag = await persist(leased, snap.etag);
          break;
        } catch {
          if (i >= 12) throw Error("Busy");
        }
      }
      if (i >= 12) throw Error("Busy");
      await new Promise((r) => setTimeout(r, 500 + Math.random() * 300));
      snap = await read();
    }
  }
  const file = join(tmpdir(), randomUUID() + ".sqlite");
  let status = 200,
    body: any = "",
    headers: Record<string, string> = {};
  try {
    if (snap.bytes.length > 8)
      writeFileSync(file, gunzipSync(snap.bytes.subarray(8)));
    reopen(file);
    if (snap.bytes.length === 8) seed();
    const output = {
      setHeader: (k: string, v: string) => (headers[k] = v),
      writeHead: (s: number, h: any) => {
        status = s;
        Object.assign(headers, h);
      },
      end: (data: any) => (body = data),
    };
    await handler(req, output as any);
    if (
      write &&
      status < 400 &&
      path !== "/api/tick" &&
      cfg.TICK_ON_WRITE === "1"
    )
      await tick().catch(() => {});
    db.close();
    if (write)
      await persist(
        Buffer.concat([Buffer.alloc(8), gzipSync(readFileSync(file))]),
        snap.etag,
      );
    res.writeHead(status, headers);
    res.end(body);
  } finally {
    try {
      db.close();
    } catch {}
    for (const suffix of ["", "-wal", "-shm"])
      rmSync(file + suffix, { force: true });
  }
}
export default function route(req: IncomingMessage, res: ServerResponse) {
  queue = queue
    .then(() => serve(req, res))
    .catch(() => {
      if (!res.headersSent) res.writeHead(503, { "Retry-After": "5" });
      res.end();
    });
  return queue;
}
