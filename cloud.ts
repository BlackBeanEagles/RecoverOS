import { get, put } from "@vercel/blob";
import { randomUUID, createHmac, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import type { IncomingMessage, ServerResponse } from "node:http";
import { db, reopen, seed, one, env } from "./db.ts";
import { handler } from "./server.ts";
import { judge } from "./judge.ts";
import { tick } from "./workflow.ts";

// A single compressed private snapshot for a small challenge tenant.
// The first eight bytes hold a bounded writer lease. Commit against its exact ETag.
const preview = process.env.VERCEL_ENV === "preview";
const name = preview
  ? "recoveros/preview/" +
    (process.env.VERCEL_DEPLOYMENT_ID ||
      process.env.VERCEL_GIT_COMMIT_SHA ||
      "local") +
    ".sqlite.gz"
  : "recoveros/v1.sqlite.gz";
type Snapshot = { bytes: Buffer; etag?: string };
async function read(): Promise<Snapshot> {
  const r = await get(name, { access: "private", useCache: false });
  if (!r) return { bytes: Buffer.alloc(8) };
  if (r.statusCode !== 200) throw Error("Snapshot unavailable");
  return {
    bytes: Buffer.from(await new Response(r.stream).arrayBuffer()),
    // A compressed private GET wraps the storage revision in a weak HTTP validator.
    etag:
      r.headers.get("content-encoding") && r.blob.etag.startsWith("W/")
        ? r.blob.etag.slice(2)
        : r.blob.etag,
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
  const cfg = env;
  if (!cfg.BLOB_READ_WRITE_TOKEN || !cfg.APP_SECRET || !cfg.OPS_PASSWORD)
    throw Error("Configure deployment");
  // A short-lived, host-only preview session lets reviewers use the static desk
  // after authenticating to the same /api/unlock route with HTTP Basic.
  const basic =
    "Basic " + Buffer.from("ops:" + cfg.OPS_PASSWORD).toString("base64");
  if (preview) {
    const sign = (until: string) =>
      createHmac("sha256", cfg.APP_SECRET!)
        .update(JSON.stringify([name, until, cfg.OPS_PASSWORD]))
        .digest("hex");
    const cookie = req.headers.cookie?.match(
      /(?:^|;\s*)__Host-recoverPreview=(\d{13})\.([0-9a-f]{64})(?:;|$)/,
    );
    if (
      !req.headers.authorization &&
      cookie &&
      Number(cookie[1]) > Date.now() &&
      timingSafeEqual(Buffer.from(sign(cookie[1])), Buffer.from(cookie[2]))
    ) {
      req.headers.authorization = basic;
    }
    if (
      req.method === "GET" &&
      path === "/api/unlock" &&
      req.headers.authorization === basic
    ) {
      const until = String(Date.now() + 1800000);
      res.writeHead(302, {
        "Set-Cookie":
          "__Host-recoverPreview=" +
          until +
          "." +
          sign(until) +
          "; Path=/; Max-Age=1800; Secure; HttpOnly; SameSite=Strict",
        Location: "/?ops=1",
        "Cache-Control": "no-store",
      });
      res.end();
      return;
    }
  }
  if (path === "/api/judge") return judge(req, res);
  const remote =
    (req.method === "POST" &&
      cfg.ENABLE_EVAL === "1" &&
      /^\/api\/eval\/conversations(?:\/[a-f0-9-]+\/messages)?$/.test(path)) ||
    path === "/api/chat" ||
    path === "/api/chat/history" ||
    (req.method === "POST" &&
      !!cfg.WEBHOOK_SECRET &&
      path === "/hooks/" + cfg.WEBHOOK_SECRET) ||
    path === "/api/tick";
  if (!remote && req.headers.authorization !== basic) {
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
  const scheduled = path === "/api/tick";
  // Scheduled scans use optimistic commit. A simultaneous writer wins;
  // mismatched versions are never overwritten.
  const write =
    (req.method === "POST" &&
      !["/api/replay", "/api/interpret", "/api/chat/history"].includes(path)) ||
    !snap.etag;
  if (scheduled && snap.bytes.readDoubleBE(0) > Date.now()) {
    res.writeHead(409);
    res.end();
    return;
  }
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
    const fingerprint = () =>
      JSON.stringify(
        one(
          "SELECT (SELECT max(id) FROM shipment_timeline) ledger,(SELECT max(id) FROM action_attempts) attempts,(SELECT count(*) FROM conversations) cases",
        ),
      );
    const before = scheduled ? fingerprint() : "";
    const checkpoint = scheduled
      ? one("SELECT due FROM background_jobs WHERE id='checkpoint'")?.due || 0
      : 0;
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
    const changed =
      scheduled &&
      (fingerprint() !== before || Date.now() - checkpoint >= 3600000);
    db.close();
    if (write || changed)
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
