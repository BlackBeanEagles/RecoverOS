"use client";
import { useState, useEffect } from "react";
import { Button as Btn } from "./button";
import { mean, stats, duration, segments, score, ratio } from "./metrics";
import { RiskDetails } from "./operations";
import type { Case } from "./page";
function interval(k: number, n: number) {
  if (!n) return "—";
  const z = 1.96,
    p = k / n,
    d = 1 + (z * z) / n,
    m = (p + (z * z) / (2 * n)) / d,
    h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return (
    Math.max(0, 100 * (m - h)).toFixed(1) +
    "–" +
    Math.min(100, 100 * (m + h)).toFixed(1) +
    "%"
  );
}
export function Policies({ data, act, busy }: any) {
  return (
    <>
      <p>
        Policies apply to this brand in pilot and sandbox. Automatic contact
        applies to newly synced cases. Disabled actions and unsupported
        languages route to operations. STOP always applies.
      </p>
      <div className="rules">
        {data.brands.map((b: any) => (
          <form
            key={JSON.stringify(b)}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              act("brand", {
                brand: b.brand,
                tone: f.get("tone"),
                enabled: f.has("enabled"),
                reminder: f.has("reminder"),
                actions: f.getAll("actions"),
                languages: f.getAll("languages"),
                rto: Number(f.get("rto")),
              });
            }}
          >
            <h3>{b.brand}</h3>
            <label>
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={b.enabled}
              />{" "}
              Auto-contact
            </label>
            <label>
              <input
                type="checkbox"
                name="reminder"
                defaultChecked={b.reminder}
              />{" "}
              One reminder
            </label>
            <div className="row">
              Greeting{" "}
              <select name="tone" defaultValue={b.tone}>
                {["Warm", "Direct", "Formal"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>{" "}
              RTO ₹{" "}
              <input
                type="number"
                name="rto"
                required
                min={0}
                max={10000}
                step=".01"
                defaultValue={b.rto}
              />
            </div>
            {Object.entries({
              languages: ["en", "hi", "hinglish", "ta"],
              actions: ["reattempt", "payment-mode", "rto", "address"],
            }).map(([key, opts]) => (
              <fieldset key={key}>
                <legend>Allowed {key}</legend>
                {opts.map((k) => (
                  <label key={k}>
                    <input
                      name={key}
                      value={k}
                      defaultChecked={b[key].includes(k)}
                      type="checkbox"
                    />{" "}
                    {k}
                  </label>
                ))}
              </fieldset>
            ))}
            <Btn disabled={busy}>Save policy</Btn>
          </form>
        ))}
      </div>
    </>
  );
}
const show = (v: number | null) => (v == null ? "—" : v + "%");
export function Lab({ f, now, source, data, act, src, busy, fmt }: any) {
  return (
    <>
      <article className="lab">
        <h3>Test a recovery strategy</h3>
        <p>
          {source === "pilot"
            ? "Simulation only."
            : "Applies to new eligible sandbox conversations."}{" "}
          Randomized pairs within each brand and reason. Control uses the
          standard workflow. The earliest matching active study wins. Prepaid
          review requires COD. Exposure begins when the policy runs.
        </p>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            act(
              "experiment" + src,
              Object.fromEntries(new FormData(e.currentTarget)),
            );
          }}
        >
          <input
            name="name"
            placeholder="Study name"
            minLength={3}
            maxLength={80}
            required
          />
          <select name="strategy">
            {[
              "Manual review",
              "Delayed contact",
              "No reminder",
              "Review prepaid",
              "Early escalation",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select name="brand">
            <option value="">Any brand</option>
            {data.brands.map((b: any) => (
              <option key={b.brand}>{b.brand}</option>
            ))}
          </select>
          <select name="reason">
            <option value="">Any reason</option>
            {Array.from(
              new Set<string>(data.cases.map((r: Case) => r.reason)),
            ).map((s) => (
              <option key={s} value={s}>
                {fmt(s)}
              </option>
            ))}
          </select>
          <Btn disabled={busy} variant="default">
            Start experiment
          </Btn>
        </form>
        <small>
          Delayed contact waits at least 10 minutes. Early escalation hands off
          at 15 minutes. Both depend on the scheduler. Pausing stops enrollment
          and returns pending automation to standard policy.
        </small>
      </article>
      {!data.experiments.length && (
        <article>
          No experiments yet. Outcomes appear after first exposure.
        </article>
      )}
      {data.experiments.map((e: any) => (
        <article key={e.id}>
          <header>
            <h3>
              {e.name} · {e.status}
            </h3>
            <div className="row">
              {e.status !== "Ended" &&
                [e.status === "Running" ? "Paused" : "Running", "Ended"].map(
                  (status) => (
                    <Btn
                      disabled={busy}
                      key={status}
                      onClick={() =>
                        act("experiment" + src, { id: e.id, status })
                      }
                    >
                      {status === "Ended"
                        ? "End"
                        : status === "Paused"
                          ? "Pause"
                          : "Resume"}
                    </Btn>
                  ),
                )}
            </div>
          </header>
          <p>
            {e.strategy} · {e.brand || "All brands"} ·{" "}
            {fmt(e.reason) || "All reasons"}
          </p>
          <div className="opsTable">
            <table>
              <thead>
                <tr>
                  {[
                    "Group",
                    "Assigned",
                    "Exposed",
                    "7d elapsed",
                    "Verified ≤7d",
                    "Unresolved at 7d",
                    "Yield at 7d",
                    "95% interval",
                    "Opt-out",
                    "SLA",
                    "Response",
                    "Avg first post",
                    "Avg resolve",
                    "Expense coverage",
                    "Recorded INR",
                    "Cost / rescue",
                    "Human cases",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {["Control", "Treatment"].map((arm) => {
                  const rows = f.filter(
                    (r: Case) => r.arm === arm && r.experiment === e.id,
                  );
                  const windowMs = 7 * 86400000;
                  const mature = rows.filter(
                    (r: Case) => r.assigned && r.assigned + windowMs <= now,
                  );
                  const delivered = mature.filter(
                    (r: Case) =>
                      r.verifiedAt &&
                      r.deliveredAt &&
                      r.verifiedAt >= r.assigned &&
                      r.deliveredAt >= r.verifiedAt &&
                      r.deliveredAt <= r.assigned + windowMs,
                  );
                  const missing = mature.filter(
                    (r: Case) =>
                      !(
                        (r.deliveredAt &&
                          r.deliveredAt <= r.assigned + windowMs) ||
                        (r.stage === "Returned" &&
                          r.closed <= r.assigned + windowMs)
                      ),
                  );
                  const x = stats(rows, now);
                  return (
                    <tr key={arm}>
                      {[
                        arm,
                        rows.length,
                        rows.filter((r: Case) => r.exposed).length,
                        mature.length,
                        delivered.length,
                        missing.length,
                        ratio(delivered.length, mature.length),
                        interval(delivered.length, mature.length),
                        ratio(
                          rows.filter((r: Case) => r.stage === "Opted out")
                            .length,
                          rows.length,
                        ),
                        show(x.sla),
                        show(x.response),
                        duration(
                          mean(
                            rows
                              .filter((r: Case) => r.contact)
                              .map(
                                (r: Case) =>
                                  Math.max(0, r.contact - r.at) / 60000,
                              ),
                          ),
                        ),
                        duration(x.minutes),
                        ratio(x.coverage, rows.length),
                        x.coverage
                          ? rows
                              .reduce(
                                (s: number, r: Case) => s + (r.cost || 0),
                                0,
                              )
                              .toFixed(2)
                          : "—",
                        x.per,
                        x.manual,
                      ].map((v, i) => (
                        <td key={i}>{v}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <small>
            Primary yield counts observed verified deliveries within seven days
            of assignment across all assignments aged seven days. Unresolved
            includes missing outcomes. Other measures cover all assignments.
            Exposure records the policy decision for each arm. Older studies may
            include enrollment as exposure. Seven-day yield includes all mature
            assignments, even unresolved ones. First post uses contacted cases
            and time since failure. Expenses and response describe the full arm
            to date. Small groups can fluctuate widely. Wilson intervals
            describe each arm independently. No significance test.
          </small>
        </article>
      ))}
    </>
  );
}
export function Monitor({ f, now, nav, fmt, quality }: any) {
  const [filter, set] = useState(""),
    [page, go] = useState(0);
  const list: Case[] = f.filter((r: Case) =>
    quality ? segments.Review(r, now) || r.detected || r.verdict : !r.closed,
  );
  const facets: Record<string, (r: Case) => unknown> = quality
    ? {
        "Needs review": (r) => segments.Review(r, now) && !r.verdict,
        Unclear: (r) => r.flag === "Unclear",
        "Invalid date": (r) => r.flag === "Invalid date",
        "PIN failures": (r) => r.flag === "Invalid PIN",
        "Policy blocks": (r) => r.flag === "Policy review",
        Escalations: (r) => r.intervened,
        Incorrect: (r) => r.verdict === "Incorrect",
        "TMS conflicts": (r) => r.execution === "Conflict",
        Disputes: (r) => r.disputed,
        ...Object.fromEntries(
          [...new Set<string>(list.map((r) => r.category).filter(Boolean))].map(
            (k) => [k, (r: Case) => r.category === k],
          ),
        ),
      }
    : {
        "High risk": (r) => score(r, now) >= 70,
        "SLA attention": (r) => segments["At risk"](r, now),
        "Human review": (r) => r.owner !== "Assistant",
        Disputes: (r) => r.disputed,
      };
  const shown = filter ? list.filter(facets[filter]) : list;
  const avg = mean(list.filter((r) => r.modelMs != null).map((r) => r.modelMs));
  return (
    <>
      <article>
        <h3>{quality ? "Conversation review" : "Open cases by priority"}</h3>
        <p>
          {quality
            ? "Latest decision per case · mean model time " +
              (avg == null ? "unavailable" : avg + " ms") +
              ". Open a case to compare the message and result, then record a review."
            : "Rule-based points, high risk at 70. Open a case to review the evidence and intervene."}
        </p>
        <div className="switches">
          {Object.entries({ "": () => true, ...facets }).map(([k, fn]) => (
            <button
              key={k}
              className={k === filter ? "chosen" : ""}
              onClick={() => {
                set(k);
                go(0);
              }}
            >
              {k || "All"} ({list.filter(fn).length})
            </button>
          ))}
        </div>
      </article>
      <div className="rules">
        {shown.slice(page * 12, page * 12 + 12).map((r) => (
          <button
            className="monitor"
            key={r.id}
            onClick={() => nav(quality ? 5 : 1, r)}
          >
            <h4>
              {r.awb} · {r.brand}
            </h4>
            <p>
              {fmt(r.reason)} · {r.stage}
            </p>
            {quality ? (
              <>
                <b>
                  {r.detected || "Unclassified"} · {r.lang || r.language}
                </b>
                <p>
                  {r.engine || "No telemetry"}{" "}
                  {r.ms != null ? r.ms + " ms decision" : ""} ·{" "}
                  {r.execution || "No write"}
                </p>
                {r.category || r.flag || r.verdict || "Open record"}{" "}
                {r.verdict && r.flag ? " · " + r.verdict : ""}
              </>
            ) : (
              <RiskDetails r={r} now={now} />
            )}
          </button>
        ))}
      </div>
      <footer>
        {shown.length} matching cases{" "}
        <div>
          <Btn disabled={!page} onClick={() => go(page - 1)}>
            Previous
          </Btn>
          <Btn
            disabled={(page + 1) * 12 >= shown.length}
            onClick={() => go(page + 1)}
          >
            Next
          </Btn>
        </div>
      </footer>
    </>
  );
}
export function Views({ filters, F, P, I, source, reset }: any) {
  const key = "recover-views-" + source;
  const [saved, set] = useState<Record<string, Record<string, string>>>({});
  useEffect(() => {
    try {
      set(JSON.parse(localStorage.getItem(key) || "{}"));
    } catch {
      set({});
    }
  }, [key]);
  const update = (x: typeof saved) => {
    set(x);
    localStorage.setItem(key, JSON.stringify(x));
  };
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name")).trim();
        if (name) update({ ...saved, [name]: filters });
        e.currentTarget.reset();
      }}
    >
      <select
        value={filters.segment || "All"}
        onChange={(e) => {
          F({ ...filters, segment: e.target.value });
          P(0);
          I("");
        }}
      >
        {Object.keys(segments).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      <input name="name" required placeholder="Filter name" maxLength={36} />
      <Btn>Save filters</Btn>
      {Object.keys(saved).map((k) => (
        <span key={k}>
          <button
            type="button"
            className="textLink"
            onClick={() => {
              reset();
              F(saved[k]);
            }}
          >
            {k}
          </button>{" "}
          <button
            type="button"
            aria-label={"Delete " + k}
            onClick={() => {
              const x = { ...saved };
              delete x[k];
              update(x);
            }}
          >
            ×
          </button>
        </span>
      ))}
    </form>
  );
}
