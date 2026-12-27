import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import {
  createHash,
  randomUUID,
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
export const uid = randomUUID,
  hash = (s: string) => createHash("sha256").update(s).digest("hex");
// Never use a shared live tenant or its webhook from a branch deployment.
export const env =
  process.env.VERCEL_ENV === "preview"
    ? ({
        ...process.env,
        TMS_API_KEY: process.env.PREVIEW_TMS_API_KEY,
        WEBHOOK_SECRET: process.env.PREVIEW_WEBHOOK_SECRET,
        POLL: "0",
      } as NodeJS.ProcessEnv)
    : process.env;
const path = env.DB_PATH || "storage/recovery.sqlite";
if (!env.RECOVER_CLOUD) mkdirSync("storage", { recursive: true });
export let db = new DatabaseSync(env.RECOVER_CLOUD ? ":memory:" : path);
export const run = (s: string, ...p: any[]) => db.prepare(s).run(...p);
export const all = (s: string, ...p: any[]): any[] => db.prepare(s).all(...p);
export const one = (s: string, ...p: any[]): any => db.prepare(s).get(...p);
function initialize() {
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS tenants(id TEXT PRIMARY KEY,secret TEXT);
CREATE TABLE IF NOT EXISTS shipments(id TEXT PRIMARY KEY,tenant TEXT REFERENCES tenants,awb TEXT,brand TEXT,city TEXT,mode TEXT,language TEXT,courier TEXT,status TEXT,UNIQUE(tenant,awb));
CREATE TABLE IF NOT EXISTS ndr_events(id TEXT PRIMARY KEY,shipment TEXT REFERENCES shipments,reason TEXT,attempt INTEGER,at INTEGER,received INTEGER,deadline INTEGER);
CREATE TABLE IF NOT EXISTS conversations(id TEXT PRIMARY KEY,event TEXT UNIQUE REFERENCES ndr_events,stage TEXT,contact INTEGER,reply INTEGER,closed INTEGER,owner TEXT,reminded INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS conversation_states(cid TEXT PRIMARY KEY REFERENCES conversations,body TEXT);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,cid TEXT REFERENCES conversations,at INTEGER,actor TEXT,text TEXT);
CREATE TABLE IF NOT EXISTS recovery_actions(id TEXT PRIMARY KEY,cid TEXT REFERENCES conversations,kind TEXT,payload TEXT,state TEXT,at INTEGER,updated INTEGER,UNIQUE(cid,kind,payload));
CREATE TABLE IF NOT EXISTS action_attempts(id INTEGER PRIMARY KEY,action TEXT REFERENCES recovery_actions,at INTEGER,result TEXT);
CREATE TABLE IF NOT EXISTS shipment_timeline(id INTEGER PRIMARY KEY,cid TEXT REFERENCES conversations,at INTEGER,actor TEXT,event TEXT,previous TEXT,stage TEXT,evidence TEXT);
CREATE TRIGGER IF NOT EXISTS immutable BEFORE UPDATE ON shipment_timeline BEGIN SELECT RAISE(ABORT,'append only'); END;
CREATE TRIGGER IF NOT EXISTS permanent BEFORE DELETE ON shipment_timeline BEGIN SELECT RAISE(ABORT,'append only'); END;
CREATE TABLE IF NOT EXISTS opt_outs(shipment TEXT PRIMARY KEY REFERENCES shipments,at INTEGER);
CREATE TABLE IF NOT EXISTS courier_evidence(event TEXT PRIMARY KEY REFERENCES ndr_events,remark TEXT);
CREATE TABLE IF NOT EXISTS brand_rules(brand TEXT PRIMARY KEY,body TEXT);
CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY,cid TEXT REFERENCES conversations,at INTEGER,verdict TEXT,expected TEXT,reason TEXT);
CREATE TABLE IF NOT EXISTS review_details(review INTEGER PRIMARY KEY REFERENCES reviews,category TEXT,mid INTEGER REFERENCES messages,actual TEXT,target TEXT);
CREATE TABLE IF NOT EXISTS decisions(id INTEGER PRIMARY KEY,cid TEXT REFERENCES conversations,at INTEGER,lang TEXT,intent TEXT,flag TEXT,ms INTEGER,engine TEXT);
CREATE TABLE IF NOT EXISTS experiments(id TEXT PRIMARY KEY,tenant TEXT REFERENCES tenants,name TEXT,brand TEXT,reason TEXT,strategy TEXT,status TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS exposures(cid TEXT PRIMARY KEY REFERENCES conversations,experiment TEXT REFERENCES experiments,brand TEXT,reason TEXT,arm TEXT,assigned INTEGER,exposed INTEGER);
CREATE INDEX IF NOT EXISTS decision_case ON decisions(cid,id);
CREATE INDEX IF NOT EXISTS review_case ON reviews(cid,id);
CREATE INDEX IF NOT EXISTS action_case ON recovery_actions(cid,at);
CREATE TABLE IF NOT EXISTS audit_logs(id INTEGER PRIMARY KEY,at INTEGER,actor TEXT,operation TEXT,target TEXT);
CREATE TABLE IF NOT EXISTS brand_configs(brand TEXT PRIMARY KEY,rto REAL,enabled INTEGER);
CREATE TABLE IF NOT EXISTS recovery_metrics(id INTEGER PRIMARY KEY,cid TEXT REFERENCES conversations,category TEXT,cost REAL CHECK(cost>=0),at INTEGER);
CREATE INDEX IF NOT EXISTS expenses_case ON recovery_metrics(cid);
CREATE TABLE IF NOT EXISTS human_assignments(id INTEGER PRIMARY KEY,cid TEXT REFERENCES conversations,owner TEXT,at INTEGER);
CREATE TABLE IF NOT EXISTS integration_health(id INTEGER PRIMARY KEY,tenant TEXT,at INTEGER,code INTEGER,method TEXT);
CREATE TABLE IF NOT EXISTS background_jobs(id TEXT PRIMARY KEY,kind TEXT,due INTEGER,body TEXT);
CREATE INDEX IF NOT EXISTS bytime ON ndr_events(at);
CREATE INDEX IF NOT EXISTS msg ON messages(cid,id);
CREATE INDEX IF NOT EXISTS ledger ON shipment_timeline(cid,id);
CREATE INDEX IF NOT EXISTS jobs ON background_jobs(due);
CREATE INDEX IF NOT EXISTS calls ON integration_health(tenant,at);
CREATE INDEX IF NOT EXISTS act ON recovery_actions(state,updated);
CREATE VIEW IF NOT EXISTS cases AS SELECT c.*,s.awb,s.id shipment,s.tenant,s.brand,s.city,s.mode,s.language,s.courier,s.status,n.reason,n.at,n.received,n.deadline,n.attempt FROM conversations c JOIN ndr_events n ON c.event=n.id JOIN shipments s ON s.id=n.shipment;`);
}
initialize();
export function reopen(file: string, isolated = false) {
  db = new DatabaseSync(file);
  initialize();
  main = !isolated && env.TMS_API_KEY ? tenant(env.TMS_API_KEY) : "";
}
const key = () => {
  if (!env.APP_SECRET || env.APP_SECRET.length < 32)
    throw Error("Set APP_SECRET");
  return Buffer.from(hash(env.APP_SECRET), "hex");
};
export function tenant(token: string) {
  const id = hash(token);
  if (!one("SELECT id FROM tenants WHERE id=?", id)) {
    const iv = randomBytes(12),
      c = createCipheriv("aes-256-gcm", key(), iv);
    const body = Buffer.concat([c.update(token), c.final()]);
    run(
      "INSERT INTO tenants VALUES(?,?)",
      id,
      Buffer.concat([iv, c.getAuthTag(), body]).toString("base64"),
    );
  }
  return id;
}
export function secret(id: string) {
  const b = Buffer.from(
      one("SELECT secret FROM tenants WHERE id=?", id).secret,
      "base64",
    ),
    d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString();
}
export const get = (id: string) => one("SELECT * FROM cases WHERE id=?", id);
export function tx<T>(fn: () => T) {
  // Batched ingestion owns the transaction, including first contact.
  if (db.isTransaction) return fn();
  db.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function log(
  id: string,
  event: string,
  evidence = "",
  stage?: string,
  actor = "System",
) {
  const prev = one("SELECT stage FROM conversations WHERE id=?", id).stage;
  if (stage)
    run(
      "UPDATE conversations SET stage=?,closed=? WHERE id=?",
      stage,
      ["Closed", "Opted out", "Delivered", "Returned"].includes(stage)
        ? Date.now()
        : null,
      id,
    );
  run(
    "INSERT INTO shipment_timeline VALUES(NULL,?,?,?,?,?,?,?)",
    id,
    Date.now(),
    actor,
    event,
    prev,
    stage || prev,
    evidence,
  );
}
export function ingest(t: string, a: any) {
  if (
    !a?.ndr_id ||
    !a.awb ||
    !a.reason_code ||
    !Number.isFinite(Date.parse(a.attempted_at))
  )
    throw Error("Invalid event");
  const event = t + ":" + a.ndr_id,
    shipment = t + ":" + a.awb;
  const old = one("SELECT id FROM conversations WHERE event=?", event);
  const remark =
    typeof a.courier_remark === "string"
      ? a.courier_remark
          .slice(0, 300)
          .replace(/(?:\+?91[- .]?)?[6-9](?:[ .-]?\d){9}(?!\d)/g, "[phone]")
      : "";
  if (old) {
    if (remark)
      run("INSERT OR IGNORE INTO courier_evidence VALUES(?,?)", event, remark);
    return old.id;
  }
  const id = uid(),
    at = Date.parse(a.attempted_at);
  run(
    "INSERT OR IGNORE INTO shipments VALUES(?,?,?,?,?,?,?,?,?)",
    shipment,
    t,
    a.awb,
    a.brand,
    a.address?.city || "Unknown",
    a.payment_mode || "Unknown",
    a.customer?.preferred_language || "unknown",
    a.courier || "Unspecified",
    "NDR",
  );
  run(
    "INSERT INTO ndr_events VALUES(?,?,?,?,?,?,?)",
    event,
    shipment,
    a.reason_code,
    a.attempt_no || 1,
    at,
    Date.now(),
    at + 1800000,
  );
  run(
    "INSERT INTO conversations(id,event,stage,owner) VALUES(?,?,'New','Assistant')",
    id,
    event,
  );
  run("INSERT INTO conversation_states VALUES(?,'{}')", id);
  if (remark)
    run("INSERT OR IGNORE INTO courier_evidence VALUES(?,?)", event, remark);
  log(
    id,
    "Failure received",
    a.reason_code,
    t === "pilot" ? "New" : undefined,
    t === "pilot" ? "Pilot" : "TMS",
  );
  return id;
}
export function seed() {
  run("INSERT OR IGNORE INTO tenants VALUES('pilot',NULL)");
  if (existsSync("data/ndr_events.jsonl"))
    tx(() => {
      for (const line of readFileSync("data/ndr_events.jsonl", "utf8")
        .trim()
        .split("\n"))
        ingest("pilot", JSON.parse(line));
    });
}
export let main = env.TMS_API_KEY ? tenant(env.TMS_API_KEY) : "";
