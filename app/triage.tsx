"use client";
import { deskFetch } from "./deskFetch";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Clock3,
  Download,
  ChevronRight,
  ShieldAlert,
  Boxes,
} from "lucide-react";
import type { Case } from "./page";
import {
  action,
  day,
  score,
  segments,
  stats,
  ratio,
  duration,
  factors,
  rescued,
  progression,
  stages,
  depth,
} from "./metrics";
import { Button as Btn } from "./button";
const num = (n: number) => n.toLocaleString("en-IN");
const percent = (n: number | null) => (n === null ? "—" : n + "%");
const wait = (ms: number) => duration(Math.ceil(Math.abs(ms) / 60000));
const owner = (r: Case) =>
  r.owner === "Assistant" ? "AI" : r.owner === "Ops" ? "Unassigned" : r.owner;
export function summary(r: Case) {
  if (r.closed)
    return r.stage === "Opted out"
      ? "Contact suppressed. No reminder or outreach is allowed."
      : r.stage === "Delivered"
        ? "Check the delivery evidence and prior operation."
        : "Review the recorded closure. No further outreach.";
  if (r.stage === "Verification" || r.execution === "Conflict")
    return "Compare the requested change with the shipment record. Hold further writes until reconciled.";
  if (r.disputed)
    return "Compare the courier remark with the customer account. Let an operator resolve the discrepancy.";
  if (r.stage === "Monitoring")
    return "Check shipment status for delivery evidence. The verified change alone does not establish delivery.";
  if (r.stage === "Delayed")
    return "Wait for the assigned contact policy. Check the next worker run.";
  if (r.stage === "Executing")
    return "Wait for the active write and matching read-back.";
  if (r.flag === "Invalid PIN")
    return "Ask for a corrected six-digit PIN. Check serviceability before confirming.";
  if (r.owner !== "Assistant" && r.reply)
    return "Read the latest customer reply before continuing. Check consent and correct any conflicting proposal.";
  if (r.contact && !r.reply && r.owner === "Assistant")
    return r.reminded
      ? "Reminder already posted. Leave follow-up to the desk."
      : "Wait for the customer. One reminder is possible if policy allows.";
  if (r.reply)
    return "Check the proposed change and confirm the latest customer instruction before proceeding.";
  return (
    (
      {
        ADDRESS_ISSUE:
          "Collect a corrected address, landmark and PIN before confirming a change.",
        COD_NOT_READY:
          "Confirm COD eligibility and ask whether the customer wants a prepaid link.",
        CUSTOMER_REFUSED:
          "Clarify whether the order is recognized. Require explicit consent before a return.",
      } as Record<string, string>
    )[r.reason] ||
    "Ask for a new delivery day and time slot. Confirm an eligible date in IST."
  );
}
export function exportReport(rows: Case[], source: string, now: number) {
  const m = stats(rows, now);
  const clean = (v: unknown) => {
    const s = String(v ?? "");
    return (
      '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"'
    );
  };
  const totals = progression(rows);
  const report = [
    ["RecoverOS · Confidential", source, new Date(now).toISOString()],
    [
      ...stages.map(([name]) => name),
      "SLA %",
      "Closed",
      "Recorded INR",
      "Cases costed",
      "INR per rescue",
    ],
    [
      ...totals,
      m.sla,
      m.closed,
      m.coverage ? rows.reduce((s, r) => s + (r.cost || 0), 0) : "",
      m.coverage,
      m.per,
    ],
    [],
    [
      "AWB",
      "Last funnel stage",
      "Brand",
      "Failure date IST",
      "Reason",
      "Stage",
      "Owner",
      "SLA",
      "Priority points",
      "Next step",
      "Recommendation",
      "Latest write",
      "Verified recovery",
      "Recorded INR",
    ],
    ...rows.map((r) => [
      r.awb,
      stages[depth(r)][0],
      r.brand,
      day(r.at),
      r.reason,
      r.stage,
      owner(r),
      r.contact
        ? r.contact > r.deadline
          ? "Late"
          : "On time"
        : r.closed
          ? "Closed"
          : r.deadline <= now
            ? "Overdue"
            : "Pending",
      score(r, now),
      action(r),
      summary(r),
      r.execution,
      rescued(r),
      r.cost,
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob(
      ["\uFEFF" + report.map((line) => line.map(clean).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "RecoverOS-" + source + "-" + day(now) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function Workbench({ p, period, points }: any) {
  const { now, stamp, nav, fmt, drill } = p,
    f: Case[] = p.f;
  const [view, set] = useState("All"),
    [focus, select] = useState("");
  const group = (s: string) => f.filter((r) => segments[s](r, now));
  const tabs = ["All", "Action required", "Replied", "Conflicts", "Unassigned"];
  const [offset, jump] = useState(0);
  const matches = group(view);
  const start = offset < matches.length ? offset : 0;
  const size = 10;
  const list = matches.slice(start, start + size),
    r = list.find((x) => x.id === focus) || list[0];
  const m = stats(f, now);
  const waits = f
    .filter((r) => r.contact)
    .map((r) => Math.max(0, r.contact - r.at))
    .sort((a, b) => a - b);
  const quant = (x: number) =>
    waits.length && x === 0.5 && waits.length % 2 === 0
      ? wait((waits[waits.length / 2 - 1] + waits[waits.length / 2]) / 2)
      : waits.length
        ? wait(waits[Math.ceil(x * waits.length) - 1])
        : "—";
  const cards = [
    ["NDR cases", num(m.n), "All failure events", "All"],
    ["Contacted", num(m.contact), percent(m.reach) + " posted", "Contacted"],
    [
      "Response rate",
      percent(m.response),
      num(f.filter((r) => r.reply).length) + " replied / all",
      "Responded",
    ],
    [
      "Verified recovery",
      num(m.verified),
      percent(m.rate) + " delivered / all",
      "Recovered",
    ],
    ["Cost per rescue", m.per, num(m.coverage) + " cases costed", "Costed"],
  ];
  const latest = points.slice(-14),
    max = Math.max(1, ...latest.map((d: any) => d.n));
  const counts = ["Overdue", "Due soon", "Late contact"];
  const urgent = counts.flatMap((k) =>
    group(k)
      .sort((a, b) =>
        k === "Late contact" ? b.contact - a.contact : a.deadline - b.deadline,
      )
      .slice(0, 1),
  );
  return (
    <>
      <div className="kpis ribbon">
        <button
          className="lead"
          onClick={() => drill("SLA cohort")}
          title="First post within 30 minutes divided by contacted or due cases"
        >
          <span>First-contact SLA</span>
          <strong>{percent(m.sla)}</strong>
          <small>
            {num(group("On time").length)} on time /{" "}
            {num(group("SLA cohort").length)} eligible
          </small>
        </button>
        <div className="spark">
          <span>Daily failures</span>
          <div>
            {latest.map((d: any) => (
              <button
                title={d.d + " · " + d.n + " cases"}
                aria-label={"Show " + d.d}
                key={d.d}
                onClick={() => p.showChange("", d.d)}
                style={{ height: Math.max(6, (100 * d.n) / max) + "%" }}
              />
            ))}
          </div>
          <small>{period} · IST</small>
        </div>
        {cards.map(([label, value, sub, key]) => (
          <button
            key={key}
            title={label + " · " + sub + " · " + period}
            onClick={() => (key === "Costed" ? p.economics() : drill(key))}
          >
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{sub}</small>
          </button>
        ))}
      </div>
      <div className="workbench">
        <article className="intake">
          <header>
            <h3>
              <Boxes />
              Priority recovery queue
            </h3>
            <button className="textLink" onClick={() => drill(view)}>
              Full queue <ArrowRight />
            </button>
          </header>
          <div className="switches">
            {tabs.map((k) => (
              <button
                key={k}
                className={view === k ? "chosen" : ""}
                onClick={() => {
                  jump(0);
                  set(k);
                  select("");
                }}
              >
                {k} {num(group(k).length)}
              </button>
            ))}
          </div>
          <div className="opsTable compact">
            <table>
              <thead>
                <tr>
                  {[
                    "Shipment",
                    "Reason",
                    "Try",
                    "SLA",
                    "Owner",
                    "Score",
                    "Next step",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((x, i) => (
                  <tr
                    key={x.id}
                    aria-selected={x === r}
                    tabIndex={0}
                    onClick={() =>
                      window.innerWidth <= 640 ? nav(1, x) : select(x.id)
                    }
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter") nav(1, x);
                      if (["ArrowDown", "ArrowUp"].includes(e.key)) {
                        e.preventDefault();
                        const j = Math.min(
                          list.length - 1,
                          Math.max(0, i + (e.key === "ArrowUp" ? -1 : 1)),
                        );
                        select(list[j].id);
                        (
                          e.currentTarget.parentElement?.children[
                            j
                          ] as HTMLElement
                        )?.focus();
                      }
                    }}
                  >
                    <td>
                      <b>{x.awb}</b>
                      <small>
                        {x.brand} · {x.lang || x.language}
                      </small>
                    </td>
                    <td>
                      {fmt(x.reason)}
                      <small>{x.stage}</small>
                    </td>
                    <td>{x.attempt}</td>
                    <td>
                      <span
                        className={"reasonTag " + p.sla(x).replace(" ", "")}
                      >
                        {p.sla(x)}
                      </span>
                    </td>
                    <td>{owner(x)}</td>
                    <td
                      title={factors(x, now)
                        .map((a) => a.join(" +"))
                        .join(", ")}
                    >
                      <b>{score(x, now)}</b>
                    </td>
                    <td>
                      <button onClick={() => nav(1, x)}>
                        {action(x)} <ChevronRight />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!list.length && (
            <p>No cases in this view. Choose All or adjust the cohort.</p>
          )}
          <footer>
            <small>
              {matches.length ? start + 1 : 0}–{start + list.length} of{" "}
              {num(group(view).length)} · Select a row to inspect
            </small>
            <div className="pager4">
              <button disabled={!start} onClick={() => jump(start - size)}>
                Previous
              </button>
              <button
                disabled={start + size >= matches.length}
                onClick={() => jump(start + size)}
              >
                Next
              </button>
            </div>
            <small>↑ ↓ Navigate · Enter Open</small>
          </footer>
        </article>
        <div className="rail">
          <article className="clockbox">
            <header>
              <h3>
                <Clock3 />
                SLA attention
              </h3>
            </header>
            <div className="deadlines">
              {counts.map((k) => (
                <button key={k} onClick={() => drill(k)}>
                  <b>{num(group(k).length)}</b>
                  {k}
                </button>
              ))}
            </div>
            <small>
              First post delay · Median {quant(0.5)} · P90 {quant(0.9)}
            </small>
            <div className="pager4">
              {["Unassigned", "Human review"].map((k, i) => (
                <button key={k} onClick={() => drill(i ? "Human review" : k)}>
                  {k} · {num(group(k).length)}
                </button>
              ))}
            </div>
            {urgent.map((x) => (
              <button className="breach" key={x.id} onClick={() => nav(1, x)}>
                <b>{x.awb}</b>
                <span>
                  {wait((x.contact || now) - x.deadline)}{" "}
                  {(x.contact || now) >= x.deadline ? "late" : "left"}
                </span>
                <small>
                  Failed {stamp(x.at)} · Due {stamp(x.deadline)} ·{" "}
                  {x.contact ? "Posted " + stamp(x.contact) : "No post"}
                </small>
                <small>
                  {owner(x)} · {x.stage} · {action(x)}
                </small>
              </button>
            ))}
            <button
              className="textLink"
              onClick={() =>
                drill(group("At risk").length ? "At risk" : "Late contact")
              }
            >
              Review SLA queue <ArrowRight />
            </button>
          </article>
          {r && (
            <article className="inspect">
              <header>
                <h3>{r.awb}</h3>
                <small>{score(r, now)} pts</small>
              </header>
              <small>
                {r.brand} · {r.city} · {r.stage}
              </small>
              <p>{summary(r)}</p>
              <div className="contextFacts">
                <small>
                  First post <b>{stamp(r.contact)}</b>
                </small>
                <small>
                  Deadline <b>{stamp(r.deadline)}</b>
                </small>
                <small>
                  Owner <b>{owner(r)}</b>
                </small>
              </div>
              <small className="basis">
                {factors(r, now)
                  .map(([label, n]) => label + " +" + n)
                  .join(" · ") || "No active priority factors"}
              </small>
              <small>
                {r.proof
                  ? "Courier remark available"
                  : "Courier evidence unavailable"}{" "}
                · {r.execution || "No TMS write"}
              </small>
              <div className="row">
                <Btn variant="default" onClick={() => nav(1, r)}>
                  Open case
                </Btn>
                <Btn onClick={() => nav(5, r)}>Evidence</Btn>
              </div>
              <QuickEvidence
                key={[
                  p.source,
                  r.id,
                  r.reply,
                  r.stage,
                  r.execution,
                  r.lastMessage,
                ].join("/")}
                source={p.source}
                r={r}
              />
            </article>
          )}
        </div>
      </div>
    </>
  );
}
function QuickEvidence({ source, r }: { source: string; r: Case }) {
  const [open, toggle] = useState(false);
  const [detail, load] = useState<any>();
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    load(undefined);
    deskFetch("/api/case?" + new URLSearchParams({ source, id: r.id }), {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const data = await res.json();
        if (data.cid !== r.id) throw Error();
        if (!controller.signal.aborted) load(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) load(null);
      });
    return () => controller.abort();
  }, [open, source, r.id]);
  const msg = detail?.messages.findLast((m: any) => m.actor === "Customer");
  return (
    <div className="peek">
      <button aria-expanded={open} onClick={() => toggle(!open)}>
        {open ? "Hide case notes" : "Inspect reply & consent"}
      </button>
      {open &&
        (detail ? (
          <>
            <small>Customer {msg ? "#" + msg.id : ""}</small>
            <p>{msg?.text || "No customer reply recorded"}</p>
            <small>Courier · {detail.remark || "No remark recorded"}</small>
            <small>
              Interpretation · {detail.context?.intent || "Pending"} ·{" "}
              {r.lang || r.language}
            </small>
            <small>
              Missing · {detail.context?.missing?.join(", ") || "None flagged"}
            </small>
            <small>
              Last confirmation ·{" "}
              {detail.timeline.find(
                (e: any) => e.event === "Customer confirmed",
              )?.evidence || "None recorded"}
            </small>
          </>
        ) : (
          <small role="status">
            {detail === null
              ? "Could not load. Close and retry."
              : "Loading evidence…"}
          </small>
        ))}
    </div>
  );
}
export function Evidence({ r, detail, stamp }: any) {
  return (
    <div className="guidance">
      <h4>
        <ShieldAlert />
        Recommended next step
      </h4>
      <p>{summary(r)}</p>
      <small>
        {r.reply
          ? "Customer replied"
          : r.contact
            ? "Posted · no reply"
            : "No first contact"}{" "}
        · {r.reminded ? "Reminder limit reached" : "No reminder recorded"}
      </small>
      <small>
        Consent ·{" "}
        {detail?.timeline?.some((e: any) => e.event === "Customer confirmed")
          ? "Confirmation recorded in ledger"
          : "No confirmation event"}
      </small>
      <small>
        Shipment · {r.status} ·{" "}
        {r.execution === "Uncertain"
          ? "Awaiting verification"
          : r.execution || "No write recorded"}
      </small>
      <small>Courier · {detail?.remark || "Evidence unavailable"}</small>
      <small>
        Policy ·{" "}
        {detail.timeline.find((e: any) => e.event === "Policy check")
          ?.evidence || "No recorded check"}
      </small>
      {detail.actions.length > 0 && (
        <details>
          <summary>Transport history ({detail.actions.length})</summary>
          {detail.actions.map((a: any) => (
            <div key={a.id}>
              <b>
                {a.kind} · {a.state}
              </b>
              <small title={a.id}>
                Action {a.id.slice(0, 12)} · {stamp(a.at)}
              </small>
              {detail.attempts
                ?.filter((b: any) => b.action === a.id)
                .map((b: any, i: number) => (
                  <small key={i}>
                    {stamp(b.at)} · {b.result}
                  </small>
                ))}
              <small>Last update · {stamp(a.updated)}</small>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
