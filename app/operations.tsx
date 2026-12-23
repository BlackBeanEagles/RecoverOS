"use client";
import { Button as Btn } from "./button";
import { useState } from "react";
import {
  Box,
  Truck,
  Target,
  IndianRupee,
  Clock,
  ArrowRight,
  Sparkles,
  Filter,
  ChartNoAxesCombined,
  MapPin,
  MessagesSquare,
  ShieldAlert,
  ChevronRight,
  Timer,
  CheckCircle2,
} from "lucide-react";
import {
  ComposedChart,
  Bar,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { Case } from "./page";
import {
  action,
  factors,
  score,
  segments,
  stats,
  ratio,
  day,
  duration,
  rescued,
} from "./metrics";
type Props = {
  showChange: (reason: string, date: string) => void;
  f: Case[];
  now: number;
  source: string;
  nav: (i: number, c?: Case) => void;
  drill: (s: string) => void;
  sla: (c: Case) => string;
  fmt: (s: string) => string;
  stamp: (n: number) => string;
};
const num = (n: number) => n.toLocaleString("en-IN");
const percent = (n: number | null) => (n === null ? "—" : n + "%");
const headings = ["All", "At risk", "Waiting", "Action required"];
const metrics = {
  rate: "Verified recovery",
  reach: "Contact rate",
  response: "Response rate",
  sla: "SLA compliance",
  minutes: "Resolution time",
};
export function Dashboard(p: Props) {
  const { f, now, drill, nav, fmt, source } = p;
  const [view, set] = useState("All"),
    [measure, choose] = useState<keyof typeof metrics>("rate");
  const group = (s: string) => f.filter((r) => segments[s](r, now));
  const m = stats(f, now),
    alerts = group("At risk").sort((a, b) => a.deadline - b.deadline);
  const daily = new Map<string, Case[]>();
  for (const r of f) {
    const d = day(r.at);
    if (!daily.has(d)) daily.set(d, []);
    daily.get(d)!.push(r);
  }
  const points = Array.from(daily, ([d, rows]) => ({
    d,
    ...stats(rows, now),
  })).sort((a, b) => a.d.localeCompare(b.d));
  const short = (s: string) =>
    new Date(s).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const period = points.length
    ? short(points[0].d) + " – " + short(points.at(-1)!.d)
    : "No dates";
  const responded = f.filter((r) => r.contact && r.reply),
    understood = responded.filter(
      (r) => r.detected && r.detected !== "clarify",
    ),
    accepted = understood.filter((r) => r.accepted);
  const funnel = [
    m.n,
    m.contact,
    responded.length,
    understood.length,
    accepted.length,
    accepted.filter(rescued).length,
  ];
  const recent = points
    .filter((x) => Date.parse(x.d) < Date.parse(day(now)))
    .slice(-3);
  const changes =
    recent.length === 3 &&
    Date.parse(recent[2].d) - Date.parse(recent[0].d) === 172800000
      ? Array.from(new Set(f.map((r) => r.reason)))
          .map((reason) => {
            const count = (i: number) =>
              daily.get(recent[i].d)!.filter((r) => r.reason === reason).length;
            return { reason, gain: count(1) - count(0), date: recent[1].d };
          })
          .filter((r) => r.gain > 0)
          .sort((a, b) => b.gain - a.gain)
      : [];
  const findings = [
    { label: "Replies still open", key: "Replied", Icon: MessagesSquare },
    { label: "Address issues", key: "Address", Icon: MapPin },
    { label: "TMS checks needed", key: "Conflicts", Icon: ShieldAlert },
    { label: "Due within 10 minutes", key: "Due soon", Icon: Timer },
    { label: "Action required", key: "Action required", Icon: CheckCircle2 },
    { label: "Repeat attempts", key: "Repeat attempts", Icon: Truck },
    { label: "COD not ready", key: "Cash unavailable", Icon: IndianRupee },
  ]
    .map((x) => ({ ...x, count: group(x.key).length }))
    .sort((a, b) => Number(!!b.count) - Number(!!a.count));
  const late = group("Late contact").sort((a, b) => b.contact - a.contact);
  const showLate = !alerts.length && late.length > 0;
  const cards = [
    {
      label: "NDR shipments",
      value: num(new Set(f.map((r) => r.awb)).size),
      sub: num(m.n) + " failure events",
      Icon: Box,
      key: "All",
      title: "Distinct AWBs in the selected failure cohort",
    },
    {
      label: "Verified recoveries",
      value: num(m.verified),
      sub: "Verified action cases · " + num(f.filter((r) => r.accepted).length),
      Icon: Truck,
      key: "Recovered",
      title:
        "Delivered cases after a verified address, payment or reattempt action",
    },
    {
      label: "Recovery rate",
      value: percent(m.rate),
      sub:
        num(m.closed) +
        " resolved" +
        (m.minutes == null ? "" : " · " + duration(m.minutes) + " avg"),
      Icon: Target,
      key: "Resolved",
      title:
        "Verified deliveries divided by NDR cases. Resolution is intake to closure.",
    },
    {
      label: "Cost per verified recovery",
      value: m.per,
      sub: m.coverage + " of " + num(m.n) + " cases costed",
      Icon: IndianRupee,
      key: "",
      title:
        "Logged expenses divided by recoveries. Requires costs on every case and a verified delivery.",
    },
  ];
  return (
    <div className="command">
      <div className="kpis">
        {cards.map(({ label, value, sub, Icon, key, title }) => (
          <button
            key={label}
            title={title + " · " + period + " · " + source}
            onClick={() => (key ? drill(key) : nav(7))}
          >
            <span>
              <Icon />
            </span>
            <div>
              {label}
              <strong>{value}</strong>
              <small>{sub}</small>
            </div>
          </button>
        ))}
      </div>
      <div className="deskgrid">
        <article className="attentionBox">
          <h3>
            <Clock />
            SLA attention
          </h3>
          <p>First contact within 30 minutes</p>
          <div className="counts">
            {(showLate
              ? ["Late contact", "Due soon"]
              : ["Overdue", "Due soon"]
            ).map((s) => (
              <button key={s} onClick={() => drill(s)}>
                <b>{num(group(s).length)}</b> {s}
              </button>
            ))}
          </div>
          {alerts.slice(0, 4).map((r) => (
            <button
              className="focusCase"
              key={r.id}
              onClick={() => nav(1, r)}
              title={"First contact pending · " + action(r)}
            >
              <div>
                <b>{r.awb}</b>
                <small>
                  {r.owner} · {action(r)}
                </small>
              </div>
              <span className={now >= r.deadline ? "late" : "soon"}>
                {duration(Math.ceil(Math.abs(now - r.deadline) / 60000))}{" "}
                {now >= r.deadline ? "late" : "left"}
              </span>
            </button>
          ))}
          {showLate &&
            late.slice(0, 4).map((r) => (
              <button
                key={r.id}
                className="focusCase"
                onClick={() => nav(1, r)}
                title={
                  "First contact " + p.stamp(r.contact) + " IST · " + action(r)
                }
              >
                <div>
                  <b>{r.awb}</b>
                  <small>
                    {p.stamp(r.contact)} · {r.owner}
                  </small>
                </div>
                <span className="late">
                  {duration(Math.ceil((r.contact - r.deadline) / 60000))} late
                </span>
              </button>
            ))}
          {!alerts.length && !showLate && (
            <p>No outstanding first contacts due in the next ten minutes.</p>
          )}
          <button
            className="textLink"
            onClick={() => drill(showLate ? "Late contact" : "At risk")}
          >
            Review SLA queue <ArrowRight />
          </button>
        </article>
        <article className="priorityBox">
          <header>
            <h3>Priority recovery queue</h3>
            <button className="textLink" onClick={() => drill(view)}>
              View all <ArrowRight />
            </button>
          </header>
          <div className="switches">
            {headings.map((k) => (
              <button
                key={k}
                className={view === k ? "chosen" : ""}
                onClick={() => set(k)}
              >
                {k} ({num(group(k).length)})
              </button>
            ))}
          </div>
          <Table {...p} list={group(view).slice(0, 5)} />
        </article>
        <article className="insightBox">
          <h3>
            <Sparkles />
            Recovery insights
          </h3>
          <p>From the selected cases</p>
          {changes.length > 0 && (
            <button
              onClick={() => p.showChange(changes[0].reason, changes[0].date)}
            >
              <ChartNoAxesCombined />
              <div>
                <b>{fmt(changes[0].reason)}</b> up {changes[0].gain} cases on{" "}
                {short(changes[0].date)} vs prior day
              </div>
              <ChevronRight />
            </button>
          )}
          {findings
            .slice(0, changes.length ? 2 : 3)
            .map(({ key, label, count, Icon }) => (
              <button key={key} disabled={!count} onClick={() => drill(key)}>
                <Icon />
                <div>
                  <b>{num(count)}</b> {label}
                </div>
                <ChevronRight />
              </button>
            ))}
          <button className="suggest" onClick={() => nav(9)}>
            <Sparkles />
            <div>
              <b>Ask the AI copilot</b>
              <small>Explore SLA, address issues and recovery by reason.</small>
            </div>
          </button>
        </article>
      </div>
      <div className="plotgrid">
        <article>
          <h3>
            <Filter />
            Recovery funnel
          </h3>
          <p>
            Sequential stages · share of intake and loss from previous stage
          </p>
          {[
            "NDR received",
            "Contacted",
            "Responded",
            "Intent identified",
            "Recovery action verified",
            "Delivery verified",
          ].map((s, i) => (
            <div className="frow" key={s}>
              <span>{s}</span>
              <b>{num(funnel[i])}</b>
              <div>
                <i style={{ width: ratio(funnel[i], m.n) }} />
              </div>
              <b>{ratio(funnel[i], m.n)}</b>
              <small>
                {i && funnel[i - 1] !== funnel[i]
                  ? "−" + num(funnel[i - 1] - funnel[i])
                  : ""}
              </small>
            </div>
          ))}
        </article>
        <article>
          <header>
            <h3>
              <ChartNoAxesCombined />
              Recovery trend
            </h3>
            <select
              aria-label="Trend metric"
              value={measure}
              onChange={(e) => choose(e.target.value as keyof typeof metrics)}
            >
              {Object.entries(metrics).map(([key, name]) => (
                <option value={key} key={key}>
                  {name}
                </option>
              ))}
            </select>
          </header>
          <p>
            {period} IST · daily NDR volume and {metrics[measure].toLowerCase()}
          </p>
          <ResponsiveContainer width="100%" height={196}>
            <ComposedChart
              data={points}
              margin={{ top: 14, right: 0, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="bars" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#9475fa" />
                  <stop offset="100%" stopColor="#e2dbff" />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#eceef7" />
              <XAxis
                dataKey="d"
                tickFormatter={short}
                minTickGap={20}
                tickLine={false}
                axisLine={false}
                fontSize={10}
              />
              <YAxis
                width={36}
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                fontSize={10}
              />
              <YAxis
                yAxisId="metric"
                orientation="right"
                unit={measure === "minutes" ? "m" : "%"}
                domain={measure === "minutes" ? [0, "auto"] : [0, 100]}
                tickLine={false}
                axisLine={false}
                fontSize={10}
                width={48}
              />
              <Tooltip cursor={{ fill: "#f7f6ff" }} />
              <Bar
                name="NDR cases"
                dataKey="n"
                fill="url(#bars)"
                radius={[4, 4, 0, 0]}
                maxBarSize={56}
              />
              <Line
                yAxisId="metric"
                name={metrics[measure]}
                unit={measure === "minutes" ? "m" : "%"}
                dataKey={measure}
                strokeWidth={2.5}
                stroke="#6037eb"
                dot={{ r: 3, fill: "white" }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </article>
      </div>
      <div className="statline">
        SLA met {percent(m.sla)} of contacted or due cases · Response{" "}
        {percent(m.response)} of intake ·{" "}
        {source === "pilot" ? "Pilot simulation" : "Sandbox"} · {period} ·
        Select a metric to inspect its cases.
      </div>
    </div>
  );
}
export function Table({
  list,
  nav,
  fmt,
  sla,
  stamp,
  full = false,
  now,
}: Props & { list: Case[]; full?: boolean }) {
  return (
    <div className="opsTable">
      <table>
        <thead>
          <tr>
            <th>Shipment</th>
            <th>Failure reason</th>
            <th>Try</th>
            {full && (
              <>
                <th>Language</th>
                <th>First contact · IST</th>
                <th>Stage</th>
                <th>Risk</th>
              </>
            )}
            <th>SLA</th>
            <th>Owner</th>
            <th>Next action</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id} onClick={() => nav(1, r)}>
              <td>
                <button>{r.awb}</button>
                <small>{r.brand}</small>
              </td>
              <td>
                <span className={"reasonTag " + r.reason}>{fmt(r.reason)}</span>
              </td>
              <td>{r.attempt}</td>
              {full && (
                <>
                  <td>{r.lang || r.language}</td>
                  <td>{stamp(r.contact)}</td>
                  <td>{r.stage}</td>
                  <td
                    title={factors(r, now)
                      .map((x) => x.join(" +"))
                      .join(" · ")}
                  >
                    {score(r, now) >= 70
                      ? "High"
                      : r.closed
                        ? "Closed"
                        : "Normal"}{" "}
                    · {score(r, now)}
                  </td>
                </>
              )}
              <td>
                <span className={"reasonTag " + sla(r).replace(" ", "")}>
                  {sla(r)}
                </span>
              </td>
              <td>{r.owner === "Assistant" ? "AI" : r.owner}</td>
              <td>
                <button className="nextAction">{action(r)}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!list.length && <p>No cases in this view.</p>}
    </div>
  );
}
export function RiskDetails({ r, now }: { r: Case; now: number }) {
  return (
    <div className="explain">
      <b>
        {r.closed
          ? "Closed"
          : score(r, now) >= 70
            ? "High risk"
            : "Normal risk"}{" "}
        · {score(r, now)} points
      </b>
      <p>
        {factors(r, now)
          .map(([k, v]) => k + " +" + v)
          .join(" · ") || "No active risk factors"}
      </p>
      {action(r)}
      {r.owner !== "Assistant" && !r.closed ? " · Human review required" : ""}
    </div>
  );
}
export function CaseReview({ detail, op, busy }: any) {
  return (
    <details className="review">
      <summary>Quality review ({detail.reviews.length})</summary>
      {detail.reviews.map((v: any) => (
        <p key={v.id}>
          <b>{v.verdict}</b> · Expected {v.expected} · {v.reason}
        </p>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          op("review", Object.fromEntries(new FormData(e.currentTarget)));
        }}
      >
        <select name="verdict">
          {["Correct", "Incorrect", "Ambiguous"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input
          name="expected"
          required
          minLength={2}
          maxLength={160}
          placeholder="Expected behaviour"
        />
        <input
          name="reason"
          required
          minLength={2}
          maxLength={180}
          placeholder="Reason · omit personal details"
        />
        <Btn disabled={busy}>Record review</Btn>
      </form>
    </details>
  );
}
