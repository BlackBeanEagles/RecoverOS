import {
  get,
  one,
  all,
  run,
  tx,
  log,
  uid,
  hash,
  main,
  ingest,
  env,
} from "./db.ts";
import { api, write, page, lookup } from "./tms.ts";
import { decide, eligible, say, opening, stop, type Context } from "./agent.ts";
import {
  settings,
  permitted,
  enroll,
  expose,
  assignment,
  treatment,
  safeText,
} from "./policies.ts";
export const state = (id: string): Context =>
  JSON.parse(one("SELECT body FROM conversation_states WHERE cid=?", id).body);
const save = (id: string, s: Context) =>
  run(
    "UPDATE conversation_states SET body=? WHERE cid=?",
    JSON.stringify(s),
    id,
  );
const locks = new Map<string, Promise<any>>();
export async function lock<T>(id: string, fn: () => Promise<T>): Promise<T> {
  const key = get(id)?.shipment || id,
    job = (locks.get(key) || Promise.resolve()).catch(() => {}).then(fn);
  locks.set(key, job);
  try {
    return await job;
  } finally {
    if (locks.get(key) === job) locks.delete(key);
  }
}
const muted = (c: any) =>
  one("SELECT * FROM opt_outs WHERE shipment=?", c.shipment);
function message(id: string, actor: string, text: string) {
  if (actor === "Operator" && !get(id).contact) {
    run("UPDATE conversations SET contact=? WHERE id=?", Date.now(), id);
    log(id, "First contact", "Web chat", "Human", actor);
  }
  const msg = run(
    "INSERT INTO messages VALUES(NULL,?,?,?,?)",
    id,
    Date.now(),
    actor,
    safeText(text),
  );
  log(
    id,
    actor === "Customer" ? "Customer replied" : "Chat message posted",
    "Message #" + msg.lastInsertRowid,
    undefined,
    actor,
  );
  return [{ text }];
}
export function start(id: string) {
  const c = get(id);
  if (muted(c) || c.closed) return [];
  if (c.contact)
    return all(
      "SELECT text FROM messages WHERE cid=? AND actor=? ORDER BY id LIMIT 1",
      id,
      "Assistant",
    );
  return tx(() => {
    if (c.owner !== "Assistant") return [];
    const p = settings(c.brand),
      key = opening(c.reason);
    if (
      !permitted(
        c,
        (
          {
            delivery: "reattempt",
            payment: "payment-mode",
            address: "address",
            refused: "rto",
          } as Record<string, string>
        )[key],
        c.language === "unknown" ? "en" : c.language,
      )
    ) {
      assign(id, "Ops", "Brand restriction");
      return [];
    }
    const x = enroll(c),
      strategy = treatment(id);
    if (
      x?.status === "Running" &&
      ["Manual review", "Delayed contact"].includes(x.strategy)
    )
      expose(id);
    if (strategy === "Manual review") {
      assign(id, "Ops", "Experiment manual review");
      return [];
    }
    if (strategy === "Delayed contact" && Date.now() < x.assigned + 600000) {
      if (c.stage !== "Delayed")
        log(id, "Contact delayed", "10 minutes", "Delayed");
      return [];
    }
    run("UPDATE conversations SET contact=? WHERE id=?", Date.now(), id);
    log(id, "First contact", "Web chat", "Waiting");
    const idx = Math.max(0, ["en", "hi", "hinglish", "ta"].indexOf(c.language));
    const tone = ["pilot", main].includes(c.tenant) ? p.tone : "Direct";
    const hello =
      tone === "Formal"
        ? [
            "Dear customer, ",
            "प्रिय ग्राहक, ",
            "Namaskar, ",
            "அன்புள்ள வாடிக்கையாளரே, ",
          ]
        : tone === "Warm"
          ? ["Hi! ", "नमस्ते! ", "Hi ji! ", "வணக்கம்! "]
          : [];
    return message(id, "Assistant", (hello[idx] || "") + say(c.language, key));
  });
}
export async function pin(c: any, p: string) {
  if (!/^[1-9]\d{5}$/.test(p)) return false;
  if (c.tenant === "pilot") return true;
  const r = await api(c.tenant, "/pincodes/" + p);
  return (
    r.valid === true &&
    r.serviceable === true &&
    (!r.city || r.city.toLowerCase() === c.city.toLowerCase())
  );
}
export function assign(id: string, owner: string, why: string) {
  run(
    "INSERT INTO human_assignments VALUES(NULL,?,?,?)",
    id,
    owner,
    Date.now(),
  );
  run("UPDATE conversations SET owner=? WHERE id=?", owner, id);
  log(
    id,
    "Ownership changed",
    why,
    owner === "Assistant" ? "Waiting" : "Human",
    owner,
  );
}
export async function execute(
  id: string,
  k: string,
  p: any,
  retry?: string,
  first = false,
) {
  const c = get(id),
    body = JSON.stringify(p);
  if (k !== "opt-out" && muted(c)) {
    if (retry)
      run(
        "UPDATE recovery_actions SET state='Conflict',updated=? WHERE id=?",
        Date.now(),
        retry,
      );
    return [];
  }
  const prior = one(
    "SELECT * FROM recovery_actions WHERE cid=? AND kind=? AND payload=?",
    id,
    k,
    body,
  );
  if (prior && !retry) return [];
  const aid = retry || hash(c.event + ":" + k + ":" + body);
  if (!retry)
    tx(() => {
      run(
        "INSERT INTO recovery_actions VALUES(?,?,?,?,?,?,?)",
        aid,
        id,
        k,
        body,
        "Pending",
        Date.now(),
        Date.now(),
      );
      log(id, "Action queued", k, k === "opt-out" ? "Opted out" : "Executing");
    });
  function note(result: string) {
    run(
      "INSERT INTO action_attempts VALUES(NULL,?,?,?)",
      aid,
      Date.now(),
      result,
    );
    run(
      "UPDATE recovery_actions SET state=?,updated=? WHERE id=?",
      result,
      Date.now(),
      aid,
    );
    log(id, result, k, undefined, "TMS");
  }
  let result: any = { state: "Uncertain" };
  try {
    if (c.tenant === "pilot") result = { state: "Simulated" };
    else
      result = await write(
        c.tenant,
        c.awb,
        k,
        p,
        aid,
        note,
        api,
        !!retry && !first,
        () =>
          k === "opt-out" ||
          (!muted(get(id)) &&
            !get(id).closed &&
            (k !== "reattempt" || eligible(p.date)) &&
            permitted(get(id), k, state(id).lang) &&
            !one(
              "SELECT 1 FROM messages WHERE cid=? AND actor='Customer' AND at>?",
              id,
              one("SELECT at FROM recovery_actions WHERE id=?", aid).at,
            ) &&
            one(
              "SELECT count(*) n FROM action_attempts WHERE action=? AND result='Submitted'",
              aid,
            ).n < 6),
      );
  } catch {
    result = { state: "Uncertain" };
  }
  const ok = result.state === "Verified",
    sim = result.state === "Simulated";
  const final =
    k === "opt-out"
      ? "Opted out"
      : sim
        ? "Closed"
        : ok
          ? k === "rto"
            ? "Returned"
            : "Monitoring"
          : result.state === "Uncertain"
            ? "Verification"
            : "Human";
  note(result.state);
  if (result.current)
    run(
      "UPDATE shipments SET status=?,mode=? WHERE id=?",
      result.current.status,
      result.current.payment_mode,
      c.shipment,
    );
  log(id, "Execution result", result.state, final);
  if (final === "Human") assign(id, "Ops", result.state);
  if (k === "opt-out" || (retry && (!ok || muted(c)))) return [];
  const link =
    ok && k === "payment-mode" && /^https:\/\/\S+$/.test(result.link || "")
      ? " " + result.link
      : "";
  return message(
    id,
    "Assistant",
    say(state(id).lang, sim ? "sim" : ok ? "verified" : "human") + link,
  );
}
export async function turn(id: string, input: string) {
  const c = get(id);
  if (muted(c) || !input.trim()) return [];
  const halt = stop(input);
  if (c.closed && !halt) return [];
  if (!c.contact && !halt && c.owner === "Assistant") start(id);
  if (!halt && get(id).stage === "Delayed") return [];
  const last = one(
    "SELECT text FROM messages WHERE cid=? AND actor='Customer' ORDER BY id DESC LIMIT 1",
    id,
  );
  if (
    !halt &&
    last?.text === safeText(input) &&
    ["Monitoring", "Executing", "Verification"].includes(c.stage)
  )
    return [];
  message(id, "Customer", input);
  run("UPDATE conversations SET reply=? WHERE id=?", Date.now(), id);
  if (halt) {
    const aid = hash(c.event + ":opt-out");
    const response = tx(() => {
      run(
        "INSERT INTO recovery_actions VALUES(?,?,?,?,?,?,?)",
        aid,
        id,
        "opt-out",
        "{}",
        "Pending",
        Date.now(),
        Date.now(),
      );
      run("INSERT OR IGNORE INTO opt_outs VALUES(?,?)", c.shipment, Date.now());
      run("UPDATE conversations SET reminded=1 WHERE id=?", id);
      save(id, { lang: state(id).lang || c.language, intent: "opt_out" });
      log(id, "Opt-out enforced", "Suppressed reminders", "Opted out");
      return message(id, "Assistant", say(state(id).lang, "opt_out"));
    });
    await execute(id, "opt-out", {}, aid, true);
    return response;
  }
  if (["Executing", "Verification", "Monitoring"].includes(c.stage)) {
    if (c.stage === "Monitoring" && !/^(yes|ok|thanks|हाँ|ஆம்|haan)/i.test(input))
      assign(id, "Ops", "Request after verified action");
    return [];
  }
  if (get(id).owner !== "Assistant") {
    const pending = state(id);
    if (pending.ready)
      save(id, {
        ...pending,
        ready: false,
        why: "New message during takeover requires review",
      });
    return [];
  }
  log(id, "Customer responded", "Web chat", "Responded");
  const old = state(id);
  try {
    const began = performance.now();
    const { a, text, action } = await decide(c, old, input, (p) => pin(c, p));
    const kind =
      action ||
      a.proposal ||
      (a.intent === "prepaid" ? "payment-mode" : undefined);
    if (kind === "payment-mode" && permitted(c, kind, a.lang)) {
      const study = assignment(id);
      if (study?.status === "Running" && study.strategy === "Review prepaid")
        expose(id);
    }
    const blocked =
      !permitted(c, kind, a.lang) ||
      (kind === "payment-mode" && treatment(id) === "Review prepaid");
    const dispute =
      /no (?:one|call|attempt)|nobody (?:called|came|rang|visited)|never (?:called|came|visited)|didn['’]?t (?:call|visit|come)|fake attempt|koi nahi aaya|call nahi (?:kiya|aaya)|कोई नहीं आया|कॉल नहीं किया|யாரும் வரவில்லை|அழைக்கவில்லை/i.test(
        input,
      );
    const flag = blocked
      ? "Policy review"
      : dispute
        ? "Disputed attempt"
        : a.missing?.includes("valid PIN")
          ? "Invalid PIN"
          : text === say(a.lang, "invalid")
            ? "Invalid date"
            : a.intent === "clarify"
              ? "Unclear"
              : "";
    run(
      "INSERT INTO decisions VALUES(NULL,?,?,?,?,?,?,?)",
      id,
      Date.now(),
      a.lang || "en",
      a.intent || "unknown",
      flag,
      Math.round(performance.now() - began),
      a.model || a.confidence?.includes("MiniLM") ? "Model assisted" : "Rules",
    );
    if (flag) log(id, "Review signal", flag);
    if (blocked || dispute)
      log(
        id,
        "Interpretation held",
        [a.lang, a.intent, a.proposal].filter(Boolean).join(" · "),
        undefined,
        "Assistant",
      );
    if (
      blocked ||
      dispute ||
      (flag === "Unclear" && old.intent === "clarify")
    ) {
      save(id, { ...a, ready: false, why: flag });
      assign(id, "Ops", flag);
      return message(id, "Assistant", say(a.lang, "human"));
    }
    save(id, a);
    log(
      id,
      "Language & intent",
      [a.lang, a.intent, a.confidence].join(" · "),
      undefined,
      "Assistant",
    );
    log(
      id,
      "Policy check",
      a.ready ? "Eligible · " + a.proposal : a.missing?.join(", ") || a.intent,
      "Action required",
    );
    if (a.proposal)
      log(
        id,
        "Recovery proposal",
        [a.proposal, a.why, a.fields?.date, a.fields?.slot]
          .filter(Boolean)
          .join(" · "),
        undefined,
        "Assistant",
      );
    if (action) {
      if (
        !a.ready ||
        (action === "reattempt" && !eligible(a.fields!.date)) ||
        (action === "address" && !(await pin(c, a.fields!.pincode)))
      )
        throw Error();
      log(id, "Customer confirmed", action, undefined, "Customer");
      return await execute(id, action, a.fields);
    }
    if (a.intent === "human") assign(id, "Ops", "Customer request");
    else
      log(
        id,
        "Response prepared",
        a.intent,
        a.intent === "close_politely" ? "Closed" : "Waiting",
      );
    return message(id, "Assistant", text);
  } catch {
    assign(id, "Ops", "Validation or transport unavailable");
    return message(id, "Assistant", say(old.lang || c.language, "human"));
  }
}
export async function operator(id: string, op: string, text: string) {
  const c = get(id);
  if (
    op === "reconcile" &&
    c.stage === "Verification" &&
    !muted(c) &&
    !c.closed
  ) {
    const a = one(
      "SELECT * FROM recovery_actions WHERE cid=? ORDER BY at DESC LIMIT 1",
      id,
    );
    if (!a || a.state !== "Uncertain") throw Error("No uncertain action");
    log(id, "Operator reconciliation", a.kind, undefined, "Operator");
    await execute(id, a.kind, JSON.parse(a.payload), a.id);
    return;
  }
  if (muted(c) || c.closed || ["Verification", "Executing"].includes(c.stage))
    throw Error("Unavailable");
  run(
    "INSERT INTO audit_logs VALUES(NULL,?,?,?,?)",
    Date.now(),
    "Operator",
    op,
    id,
  );
  if (op === "take") {
    assign(id, "Operator", "Manual takeover");
  } else if (op === "close")
    log(id, "Manual closure", "Desk", "Closed", "Operator");
  else if (op === "refresh") await refresh(id);
  else if (c.owner === "Assistant") throw Error("Take ownership first");
  else if (op === "resume") {
    save(id, {});
    assign(id, "Assistant", "Resumed");
    if (!c.contact) start(id);
  } else if (op === "reject") {
    save(id, {});
    log(id, "Proposal rejected", "Operator review", "Human", "Operator");
  } else if (
    op === "send" &&
    text.trim() &&
    !/discount|free delivery|refund|https?:|छूट|रिफंड|पैसे वापस|தள்ளுபடி|பணம் திரும்ப|ரீஃபண்ட்/i.test(
      text,
    )
  )
    message(id, "Operator", text);
  else if (op === "propose" || op === "approve") {
    const a =
      op === "approve"
        ? state(id)
        : (await decide(c, {}, text, (p) => pin(c, p))).a;
    if (
      !permitted(c, a.proposal, a.lang) ||
      !a.ready ||
      !["address", "reattempt", "rto"].includes(a.proposal!)
    )
      throw Error("Incomplete proposal");
    save(id, a);
    log(
      id,
      "Proposal approved",
      "Awaiting customer consent",
      "Human",
      "Operator",
    );
    message(
      id,
      "Operator",
      say(a.lang, "confirm") + " · " + Object.values(a.fields!).join(", "),
    );
    assign(id, "Assistant", "Collect consent");
  } else throw Error("Invalid operation");
}
export async function refresh(id: string) {
  const c = get(id);
  if (c.tenant === "pilot") return;
  const s = await api(c.tenant, "/shipments/" + encodeURIComponent(c.awb));
  run(
    "UPDATE shipments SET status=?,mode=? WHERE id=?",
    s.status,
    s.payment_mode,
    c.shipment,
  );
  if (s.opted_out)
    run("INSERT OR IGNORE INTO opt_outs VALUES(?,?)", c.shipment, Date.now());
  if (
    s.status !== c.status ||
    s.payment_mode !== c.mode ||
    (s.opted_out && !c.closed)
  )
    log(
      id,
      "Shipment update",
      s.status + " · " + s.payment_mode,
      s.opted_out
        ? "Opted out"
        : s.status === "DELIVERED"
          ? "Delivered"
          : /^RTO/.test(s.status)
            ? "Returned"
            : undefined,
      "TMS",
    );
}
export function followup(id: string, now = Date.now()) {
  const c = get(id);
  if (
    c.stage !== "Waiting" ||
    c.owner !== "Assistant" ||
    muted(c) ||
    !c.contact
  )
    return;
  const lastPost = one(
    "SELECT max(at) at FROM messages WHERE cid=? AND actor!='Customer'",
    id,
  )?.at;
  const elapsed =
    now -
    (c.reminded
      ? c.reply || c.contact
      : Math.max(c.reply || c.contact, lastPost || 0));
  const strategy = treatment(id),
    study = assignment(id);
  if (
    !c.reminded &&
    study?.status === "Running" &&
    ((study.strategy === "Early escalation" && elapsed >= 900000) ||
      (study.strategy === "No reminder" &&
        elapsed >= 1800000 &&
        settings(c.brand).reminder))
  )
    expose(id);
  if (
    (elapsed >= 900000 && strategy === "Early escalation") ||
    (elapsed >= 1800000 &&
      (strategy === "No reminder" ||
        (["pilot", main].includes(c.tenant) && !settings(c.brand).reminder) ||
        !permitted(c, undefined, state(id).lang || c.language)))
  )
    return assign(id, "Ops", "Reminder suppressed by policy");
  if (elapsed >= 3600000 && c.reminded)
    assign(id, "Ops", "No response after reminder");
  else if (elapsed >= 1800000 && !c.reminded)
    tx(() => {
      run("UPDATE conversations SET reminded=1 WHERE id=?", id);
      message(id, "Assistant", say(state(id).lang || c.language, "reminder"));
    });
}
export async function sync(n = 1, scheduled = false) {
  const a = await page(main, n);
  // Newly created sandbox records append at the end. Cover both edges
  // on every scheduled run while advancing the historical backfill.
  const last = Math.ceil(Number(a.total) / 50);
  const pages = [a];
  if (scheduled) {
    for (const index of new Set([
      1,
      last,
      last - 1,
      n + 1,
      n + 2,
      n + 3,
      n + 4,
      n + 5,
      n + 6,
      n + 7,
    ])) {
      if (index > 0 && index !== n && index <= last)
        pages.push(await page(main, index));
    }
  }
  const next = scheduled ? (n + 8 > last ? 1 : n + 8) : a.next_page;
  tx(() => {
    for (const event of pages.flatMap((x) => x.data)) {
      const id = ingest(main, event);
      if (
        !get(id).contact &&
        one("SELECT enabled FROM brand_configs WHERE brand=?", event.brand)
          ?.enabled !== 0
      )
        start(id);
    }
    run(
      "INSERT OR REPLACE INTO background_jobs VALUES(?,?,?,?)",
      "poll",
      "poll",
      Date.now() + (a.next_page ? 3500 : 120000),
      String(next || 1),
    );
  });
  return next;
}
export async function webhook(awb: string) {
  const a = await lookup(main, awb);
  const id = tx(() => ingest(main, a));
  if (
    !get(id).contact &&
    one("SELECT enabled FROM brand_configs WHERE brand=?", a.brand)?.enabled !==
      0
  )
    start(id);
  return id;
}
let busy = false;
export async function tick() {
  if (busy) return;
  busy = true;
  try {
    for (const c of all("SELECT id FROM conversations WHERE stage='Delayed'"))
      await lock(c.id, async () => start(c.id));
    for (const c of all(
      "SELECT id FROM conversations WHERE stage='Waiting' AND coalesce(reply,contact)<? AND reminded<=1",
      Date.now() - 900000,
    ))
      await lock(c.id, async () => followup(c.id));
    for (const a of all(
      "SELECT * FROM recovery_actions WHERE state NOT IN ('Verified','Simulated','Conflict') AND state NOT LIKE 'Rejected%' AND updated<? ORDER BY updated LIMIT 3",
      Date.now() - 60000,
    )) {
      await lock(a.cid, async () => {
        const row = one("SELECT state FROM recovery_actions WHERE id=?", a.id);
        if (row.state !== a.state) return;
        if (
          one(
            "SELECT count(*) n FROM action_attempts WHERE action=? AND result='Submitted'",
            a.id,
          ).n >= 6
        ) {
          assign(a.cid, "Ops", "Retry budget exhausted");
          run("UPDATE recovery_actions SET state='Conflict' WHERE id=?", a.id);
          return;
        }
        await execute(a.cid, a.kind, JSON.parse(a.payload), a.id);
      });
    }
    if (main && env.POLL === "1") {
      const job = one("SELECT * FROM background_jobs WHERE id='poll'");
      if (!job || job.due < Date.now() || env.RECOVER_CLOUD) {
        const next = await sync(Number(job?.body || 1), !!env.RECOVER_CLOUD);
        run(
          "INSERT OR REPLACE INTO background_jobs VALUES(?,?,?,?)",
          "checkpoint",
          "checkpoint",
          Date.now(),
          String(next),
        );
        run(
          "DELETE FROM integration_health WHERE at<?",
          Date.now() - 7 * 86400000,
        );
      }
    }
    const m = one(
      "SELECT c.id FROM cases c LEFT JOIN background_jobs b ON b.id=c.id WHERE stage='Monitoring' AND coalesce(b.due,0)<? ORDER BY b.due LIMIT 1",
      Date.now(),
    );
    if (m) {
      run(
        "INSERT OR REPLACE INTO background_jobs VALUES(?,?,?,?)",
        m.id,
        "monitor",
        Date.now() + 600000,
        "",
      );
      await lock(m.id, () => refresh(m.id));
    }
  } finally {
    busy = false;
  }
}
