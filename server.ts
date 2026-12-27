import { createServer } from "node:http";
import { enabled as semanticEnabled, classify, modelName } from "./semantic.ts";
import { existsSync, readFileSync } from "node:fs";
import { resolve, extname, sep } from "node:path";
import { z } from "zod";
import {
  env,
  seed,
  all,
  one,
  run,
  main,
  tenant,
  tx,
  ingest,
  get,
  hash,
} from "./db.ts";
import {
  start,
  turn,
  operator,
  lock,
  state,
  tick,
  sync,
  webhook,
} from "./workflow.ts";
import { decide } from "./agent.ts";
import { lookup, api } from "./tms.ts";
import {
  configure,
  settings,
  recordReview,
  experiments,
  changeExperiment,
  assignment,
  evidence,
} from "./policies.ts";
if (!env.RECOVER_CLOUD) seed();
const host = env.RECOVER_CLOUD ? "cloud" : env.HOST_BIND || "127.0.0.1",
  port = Number(env.PORT || 3210);
if (host !== "127.0.0.1" && !env.OPS_PASSWORD)
  throw Error("Set OPS_PASSWORD before binding externally");
const awb = z.string().regex(/^[\w-]{3,80}$/);
const input = z.string().max(1000);
const root = resolve("out");
export async function handler(
  req: import("node:http").IncomingMessage,
  res: import("node:http").ServerResponse,
) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  const reply = (data: any, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  try {
    const url = new URL(req.url!, "http://localhost"),
      path = url.pathname,
      post = req.method === "POST";
    if (
      host === "127.0.0.1" &&
      !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || "")
    )
      return reply({}, 403);
    if (
      req.headers.origin &&
      new URL(req.headers.origin).host !== req.headers.host
    )
      return reply({}, 403);
    if (!post && req.method !== "GET") return reply({}, 405);
    let data: any = {};
    if (post) {
      if (!req.headers["content-type"]?.includes("application/json"))
        return reply({}, 415);
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 32000) return reply({}, 413);
      }
      data = JSON.parse(body);
    }
    if (post && path.startsWith("/api/eval/") && env.ENABLE_EVAL === "1") {
      if (path === "/api/eval/conversations") {
        const token = z.string().min(6).max(512).parse(data.tms_api_key),
          t = tenant(token),
          code = awb.parse(data.awb);
        const event = await lookup(t, code);
        const id = tx(() => ingest(t, event));
        return reply({
          conversation_id: id,
          messages: await lock(id, async () => start(id)),
        });
      }
      const match = path.match(
        /^\/api\/eval\/conversations\/([\da-f-]+)\/messages$/,
      );
      if (match && get(match[1]) && get(match[1]).tenant !== "pilot")
        return reply({
          messages: await lock(match[1], () =>
            turn(match[1], input.parse(data.text)),
          ),
        });
      return reply({}, 404);
    }
    if (
      post &&
      env.WEBHOOK_SECRET &&
      path === "/hooks/" + env.WEBHOOK_SECRET &&
      main
    ) {
      const code = awb.parse(
        data.awb ||
          data.data?.awb ||
          data.payload?.awb ||
          data.ndr?.awb ||
          data.data?.ndr?.awb,
      );
      await webhook(code);
      return reply({ ok: true });
    }
    if (path === "/chat" && !post) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(readFileSync("customer.html"));
      return;
    }
    if ((path === "/api/chat" || path === "/api/chat/history") && post) {
      if (path === "/api/chat/history" && data.text !== undefined)
        return reply({}, 400);
      const id = z.string().uuid().parse(data.id),
        c = get(id);
      if (!c || !c.contact || !["pilot", main].includes(c.tenant))
        return reply({}, 404);
      if (data.text !== undefined)
        await lock(id, () => turn(id, input.parse(data.text)));
      return reply({
        brand: c.brand,
        closed: get(id).closed,
        source: c.tenant === "pilot" ? "Pilot simulation" : "TMS sandbox",
        messages: all(
          "SELECT at,actor,text FROM messages WHERE cid=? ORDER BY id",
          id,
        ),
      });
    }
    if (
      path === "/api/tick" &&
      env.CRON_SECRET &&
      req.headers.authorization === "Bearer " + env.CRON_SECRET
    ) {
      await tick();
      return reply({ ok: true });
    }
    const auth = env.OPS_PASSWORD;
    if (
      auth &&
      req.headers.authorization !==
        "Basic " + Buffer.from("ops:" + auth).toString("base64")
    ) {
      res.setHeader("WWW-Authenticate", 'Basic realm="RecoverOS"');
      return reply({}, 401);
    }
    if (path === "/api/unlock") {
      res.writeHead(302, { Location: env.RECOVER_CLOUD ? "/?ops=1" : "/" });
      res.end();
      return;
    }
    const t = url.searchParams.get("source") === "live" ? main : "pilot";
    if (path === "/api/interpret" && post) {
      const result = await classify(input.parse(data.text), "desk");
      return reply(result || { intent: "other", engine: "Rules" });
    }
    if (path === "/api/overview") {
      const cases = all(
        `SELECT c.id,c.awb,c.city,c.reason,c.brand,c.language,c.stage,c.mode,c.courier,c.at,c.deadline,c.attempt,c.contact,c.reply,c.closed,c.owner,c.received,c.status,c.reminded,x.assigned,z.category,
 EXISTS(SELECT 1 FROM courier_evidence WHERE event=c.event) proof,
 (SELECT min(at) FROM shipment_timeline WHERE cid=c.id AND stage='Delivered') deliveredAt,
 (SELECT min(updated) FROM recovery_actions WHERE cid=c.id AND state='Verified' AND kind IN ('address','payment-mode','reattempt')) verifiedAt,
 (SELECT state FROM recovery_actions WHERE cid=c.id ORDER BY at DESC LIMIT 1) execution,
 json_extract(s.body,'$.modelMs') modelMs,coalesce(d.intent,json_extract(s.body,'$.intent')) detected,
 EXISTS(SELECT 1 FROM human_assignments WHERE cid=c.id AND owner!='Assistant') intervened,
 (SELECT count(DISTINCT category) FROM recovery_metrics WHERE cid=c.id AND category IN ('Model','Messaging','Human','Voice')) costCategories,
 (SELECT sum(cost) FROM recovery_metrics WHERE cid=c.id) cost,
 (SELECT count(*) FROM messages WHERE cid=c.id AND actor!='Customer') sent
,d.intent,d.lang,d.flag,d.ms,d.engine,v.verdict,x.experiment,x.exposed,x.arm,
 EXISTS(SELECT 1 FROM decisions WHERE cid=c.id AND flag='Disputed attempt') disputed,
 (SELECT max(id) FROM messages WHERE cid=c.id AND actor='Customer') lastMessage,
 EXISTS(SELECT 1 FROM decisions WHERE cid=c.id AND intent IN ('reattempt','address_update','prepaid')) actionable,
 EXISTS(SELECT 1 FROM shipment_timeline WHERE cid=c.id AND event='Customer confirmed' AND evidence IN ('address','payment-mode','reattempt')) confirmed,
 EXISTS(SELECT 1 FROM recovery_actions a WHERE a.cid=c.id AND a.kind IN ('address','payment-mode','reattempt') AND (a.state='Verified' OR EXISTS(SELECT 1 FROM action_attempts b WHERE b.action=a.id AND b.result='Accepted'))) acknowledged,
 EXISTS(SELECT 1 FROM recovery_actions WHERE cid=c.id AND state='Verified' AND kind IN ('address','payment-mode','reattempt')) accepted
 FROM cases c JOIN conversation_states s ON s.cid=c.id LEFT JOIN decisions d ON d.id=(SELECT max(id) FROM decisions WHERE cid=c.id)
 LEFT JOIN reviews v ON v.id=(SELECT max(id) FROM reviews WHERE cid=c.id)
 LEFT JOIN review_details z ON z.review=v.id LEFT JOIN exposures x ON x.cid=c.id WHERE c.tenant=? ORDER BY c.at DESC`,
        t,
      );
      const health = one(
        "SELECT count(*) calls,sum(code BETWEEN 200 AND 299) success,max(CASE WHEN code BETWEEN 200 AND 299 THEN at END) last,sum(code=429) limited,sum(code>=500 OR code=0) failed,sum(at>?) rpm FROM integration_health WHERE tenant=?",
        Date.now() - 60000,
        main,
      );
      return reply({
        cases,
        health,
        revision: env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
        environment: env.VERCEL_ENV || "local",
        brands: all(
          "SELECT brand FROM brand_configs UNION SELECT DISTINCT brand FROM cases WHERE tenant=?",
          t,
        ).map((r) => settings(r.brand)),
        experiments: experiments(t),
        live: !!main,
        cloud: !!env.RECOVER_CLOUD,
        poll: env.POLL === "1",
        eval: env.ENABLE_EVAL === "1",
        model: semanticEnabled() ? modelName : env.LOCAL_MODEL || null,
        checkpoint: one(
          "SELECT due,body FROM background_jobs WHERE id='checkpoint'",
        ),
        job: one("SELECT * FROM background_jobs WHERE id='poll'"),
        costs: all(
          "SELECT m.id,m.at,m.cid,m.category,m.cost FROM recovery_metrics m JOIN cases c ON c.id=m.cid WHERE c.tenant=? ORDER BY m.id DESC",
          t,
        ),
      });
    }
    if (path === "/api/sync" && post && main) {
      const n = Number(
        one("SELECT body FROM background_jobs WHERE id='poll'")?.body || 1,
      );
      return reply({ next: await sync(n) });
    }
    if (path === "/api/brand" && post) {
      configure(data);
      return reply({ ok: true });
    }
    if (path === "/api/experiment" && post) {
      changeExperiment(t, data);
      return reply({ ok: true });
    }
    if (path === "/api/replay" && post) {
      const id = z.string().uuid().parse(data.id);
      if (!t || get(id)?.tenant !== t) return reply({}, 404);
      const row = one(
        "SELECT m.text,z.target FROM reviews v JOIN review_details z ON v.id=z.review JOIN messages m ON m.id=z.mid AND v.cid=m.cid WHERE v.cid=? AND v.id=?",
        id,
        z.number().int().parse(data.review),
      );
      if (!row?.target) return reply({}, 404);
      const c = get(id);
      const { a } = await decide(
        { mode: c.mode, reason: c.reason, city: c.city, language: c.language },
        {},
        row.text,
        async () => false,
      );
      return reply({
        expected: row.target,
        actual: a.intent,
        match: a.intent === row.target,
      });
    }
    if (path === "/api/case") {
      const id = url.searchParams.get("id") || "";
      if (!t || get(id)?.tenant !== t) return reply({}, 404);
      if (post)
        await lock(id, async () => {
          const text = input.parse(data.text || "");
          if (data.op === "start") start(id);
          else if (data.op === "reply") await turn(id, text);
          else if (data.op === "review") tx(() => recordReview(id, data));
          else if (data.op === "cost")
            run(
              "INSERT INTO recovery_metrics VALUES(NULL,?,?,?,?)",
              id,
              z
                .enum(["Messaging", "Model", "Voice", "Human"])
                .parse(data.category),
              z.number().min(0).max(100000).parse(data.cost),
              Date.now(),
            );
          else await operator(id, data.op, text);
        });
      return reply({
        cid: id,
        context: state(id),
        remark: evidence(
          one(
            "SELECT remark FROM courier_evidence WHERE event=?",
            get(id).event,
          )?.remark || "",
        ),
        assignment: assignment(id),
        reviews: all(
          "SELECT v.*,z.mid,z.category,z.actual,z.target FROM reviews v LEFT JOIN review_details z ON v.id=z.review WHERE v.cid=? ORDER BY v.id DESC",
          id,
        ),
        messages: all("SELECT * FROM messages WHERE cid=? ORDER BY id", id),
        timeline: all(
          "SELECT * FROM shipment_timeline WHERE cid=? ORDER BY id DESC",
          id,
        ),
        attempts: all(
          "SELECT b.action,b.at,b.result FROM action_attempts b JOIN recovery_actions a ON b.action=a.id WHERE a.cid=? ORDER BY b.id",
          id,
        ),
        actions: all(
          "SELECT id,kind,state,at,updated FROM recovery_actions WHERE cid=? ORDER BY at DESC",
          id,
        ),
      });
    }
    if (path.startsWith("/api/")) return reply({}, 404);
    const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
    if (!file.startsWith(root + sep) || !existsSync(file))
      return reply({}, 404);
    const mime: Record<string, string> = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css",
      ".js": "application/javascript",
      ".woff2": "font/woff2",
      ".svg": "image/svg+xml",
      ".ico": "image/x-icon",
    };
    res.writeHead(200, {
      "Content-Type": mime[extname(file)] || "application/octet-stream",
    });
    res.end(readFileSync(file));
  } catch (e) {
    reply(
      {
        error:
          "Request could not be completed. Check the input, case status and integration health.",
      },
      e instanceof z.ZodError ? 400 : 422,
    );
  }
}
if (!env.RECOVER_CLOUD) {
  const server = createServer(handler);
  server.listen(port, host, () =>
    console.log("RecoverOS listening on " + host + ":" + port),
  );
  setInterval(
    () => tick().catch(() => console.warn("Background sync deferred")),
    10000,
  );
}
