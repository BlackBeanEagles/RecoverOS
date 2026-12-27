import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { db, env, ingest, reopen, run } from "./db.ts";
import { handler } from "./server.ts";
import { start } from "./workflow.ts";

// Never import a pilot file or configure a tenant in a visitor database.
function examples() {
  run("INSERT INTO tenants VALUES('pilot',NULL)");
  const reasons = [
    "CUSTOMER_NOT_REACHABLE",
    "ADDRESS_ISSUE",
    "COD_NOT_READY",
    "CUSTOMER_REFUSED",
    "FUTURE_DELIVERY_REQUESTED",
  ];
  for (let i = 0; i < 20; i++) {
    const awb = "DEMO-" + (1001 + i);
    const id = ingest("pilot", {
      awb,
      ndr_id: awb,
      reason_code: reasons[i % 5],
      attempt_no: 1 + (i % 2),
      attempted_at: new Date(Date.now() - (i * 3 + 2) * 60000).toISOString(),
      brand: ["Orchid", "Northstar", "Canvas"][i % 3],
      address: { city: ["Pune", "Delhi", "Mumbai", "Chennai"][i % 4] },
      customer: { preferred_language: ["en", "hi", "hinglish", "ta"][i % 4] },
      courier: "Demo Express",
      payment_mode: "COD",
    });
    if (i < 12) start(id);
  }
}
export async function judge(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("Cache-Control", "no-store");
  const fail = (code: number) => {
    res.writeHead(code);
    res.end();
  };
  if (
    req.method !== "POST" ||
    !req.headers["content-type"]?.startsWith("application/json")
  )
    return fail(415);
  if (
    req.headers.origin &&
    new URL(req.headers.origin).host !== req.headers.host
  )
    return fail(403);
  const file = join(tmpdir(), randomUUID() + ".sqlite");
  const key = createHmac("sha256", env.APP_SECRET!)
    .update("recoveros/judge/v1")
    .digest();
  let opened = false;
  try {
    let body = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 400000) return fail(413);
    }
    const { route, id, data, state } = JSON.parse(body);
    if (
      typeof route !== "string" ||
      ![
        "overview",
        "case",
        "interpret",
        "brand",
        "experiment",
        "replay",
      ].includes(route)
    )
      return fail(403);
    if (
      route === "case" &&
      (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id))
    )
      return fail(400);
    if (!state && route !== "overview") return fail(409);
    if (state) {
      const bytes = Buffer.from(state, "base64url");
      const cipher = createDecipheriv(
        "aes-256-gcm",
        key,
        bytes.subarray(0, 12),
      );
      cipher.setAuthTag(bytes.subarray(12, 28));
      const packed = Buffer.concat([
        cipher.update(bytes.subarray(28)),
        cipher.final(),
      ]);
      writeFileSync(file, gunzipSync(packed, { maxOutputLength: 4000000 }));
    }
    reopen(file, true);
    opened = true;
    if (!state) examples();
    const request = Object.assign(
      Readable.from(data ? [JSON.stringify(data)] : []),
      {
        method: data ? "POST" : "GET",
        url:
          "/api/" +
          route +
          "?source=pilot" +
          (route === "case" ? "&id=" + id : ""),
        headers: {
          "content-type": "application/json",
          host: req.headers.host,
          authorization:
            "Basic " +
            Buffer.from("ops:" + env.OPS_PASSWORD).toString("base64"),
        },
      },
    );
    let status = 500,
      result = "";
    await handler(
      request as unknown as IncomingMessage,
      {
        setHeader: () => {},
        writeHead: (s: number) => {
          status = s;
        },
        end: (s: string) => {
          result = s;
        },
      } as unknown as ServerResponse,
    );
    db.close();
    opened = false;
    if (status !== 200) return fail(status);
    const payload = JSON.parse(result);
    if (route === "overview")
      Object.assign(payload, {
        guest: true,
        live: false,
        poll: false,
        cloud: false,
      });
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", key, iv);
    const packed = Buffer.concat([
      cipher.update(gzipSync(readFileSync(file))),
      cipher.final(),
    ]);
    if (packed.length > 255000) return fail(413);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        payload,
        state: Buffer.concat([iv, cipher.getAuthTag(), packed]).toString(
          "base64url",
        ),
      }),
    );
  } catch {
    fail(400);
  } finally {
    if (opened) db.close();
    for (const suffix of ["", "-wal", "-shm"])
      rmSync(file + suffix, { force: true });
  }
}
