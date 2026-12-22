"use client";
import { useEffect, useState, useRef } from "react";
import {
  LayoutDashboard,
  Inbox,
  MessagesSquare,
  Sparkles,
  MapPin,
  History,
  Headphones,
  Wallet,
  FlaskConical,
  Bot,
  Radio,
  Building2,
  Settings,
  ChevronRight,
  RefreshCw,
  SlidersHorizontal,
  Search,
  Package,
  Clock3,
  CircleCheck,
  ArrowUpRight,
  Send,
  ChevronLeft,
  Menu,
  X,
  Boxes,
  Route,
  CalendarDays,
  ArrowRight,
  CircleDot,
  Timer,
  ChartColumn,
  ShieldCheck,
  Activity,
} from "lucide-react";
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Button as Btn } from "./button";
type Case = {
  id: string;
  awb: string;
  brand: string;
  city: string;
  mode: string;
  reason: string;
  attempt: number;
  language: string;
  courier: string;
  stage: string;
  owner: string;
  execution: string;
  at: number;
  deadline: number;
  received: number;
  reply: number;
  contact: number;
  closed: number;
  sent: number;
  cost: number | null;
  status: string;
};
const names = [
  "Overview",
  "Live NDR queue",
  "Conversations",
  "Recovery intelligence",
  "Address intelligence",
  "Decision ledger",
  "Human operations",
  "Recovery economics",
  "Policy simulator",
  "Operations copilot",
  "Integration health",
  "Brand configuration",
  "Settings",
];
const icons = [
  LayoutDashboard,
  Inbox,
  MessagesSquare,
  Sparkles,
  MapPin,
  History,
  Headphones,
  Wallet,
  FlaskConical,
  Bot,
  Radio,
  Building2,
  Settings,
];
const colors = ["#6549e8", "#4d96fb", "#14b39b", "#f7ae45", "#ef7798"];
const reasons: Record<string, string> = {
  CUSTOMER_NOT_REACHABLE: "Unreachable",
  ADDRESS_ISSUE: "Address issue",
  CUSTOMER_REFUSED: "Refused",
  FUTURE_DELIVERY_REQUESTED: "Future delivery",
  COD_NOT_READY: "COD not ready",
};
const fmt = (s: string) => reasons[s] || s,
  num = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const date = (n: number) => new Date(n + 19800000).toISOString().slice(0, 10);
const stamp = (n: number) =>
  n
    ? new Date(n).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      })
    : "—";
const rescued = (r: Case) =>
  r.stage === "Delivered" && r.execution === "Verified";
function group(rows: Case[], key: (x: Case) => string) {
  const b = new Map<string, Case[]>();
  for (const r of rows) {
    const s = key(r);
    if (!b.has(s)) b.set(s, []);
    b.get(s)!.push(r);
  }
  return Array.from(b, ([name, g]) => ({
    name,
    value: g.length,
    rescues: g.filter(rescued).length,
  })).sort((a, b) => b.value - a.value);
}
async function api(path: string, data?: any) {
  const r = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : { cache: "no-store" },
  );
  if (r.status === 401 && location.pathname === "/")
    throw Error("Sign in to the operations desk");
  if (!r.ok)
    throw Error("Request failed. Check case status, input and TMS connection.");
  return r.json();
}
const pair = (a: string, b: any) => (
  <div className="pair" key={a}>
    <small>{a}</small>
    <b>{b ?? "—"}</b>
  </div>
);
export default function Home() {
  const [tab, T] = useState(0),
    [source, S] = useState("pilot"),
    [data, D] = useState<any>(),
    [notice, A] = useState(""),
    [busy, B] = useState(false),
    [now, N] = useState(Date.now()),
    [drawer, M] = useState(false);
  const [filters, F] = useState<Record<string, string>>({}),
    [show, H] = useState(false),
    [q, Q] = useState(""),
    [sort, O] = useState("Priority"),
    [page, P] = useState(0),
    [id, I] = useState(""),
    [detail, L] = useState<any>(),
    [text, V] = useState(""),
    [mode, U] = useState("reply");
  const [groupBy, G] = useState("reason"),
    [delay, Y] = useState(0),
    [attempt, K] = useState("All"),
    [rem, R] = useState(true),
    [rate, C] = useState(0.3),
    [question, J] = useState(""),
    [answer, W] = useState(""),
    [category, Z] = useState("Messaging"),
    [incremental, Inc] = useState(0);
  const [bucket, setBucket] = useState("Hour"),
    [engine, setEngine] = useState(""),
    [refreshing, setRefreshing] = useState(false);
  const src = "?source=" + source,
    chat = useRef<HTMLDivElement>(null);
  const sourceRef = useRef(source);
  sourceRef.current = source;
  useEffect(() => {
    if (sessionStorage.getItem("recover-source") === "live") S("live");
  }, []);
  const refresh = () =>
    api("overview" + src)
      .then((x) => {
        if (sourceRef.current !== source) return;
        D({ ...x, source });
        N(Date.now());
      })
      .catch((e) => A(e.message));
  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      if (!document.hidden) refresh();
    }, 60000);
    return () => clearInterval(t);
  }, [source]);
  const rows: Case[] = data?.source === source ? data.cases : [];
  const sla = (c: Case) =>
    c.contact
      ? c.contact <= c.deadline
        ? "On time"
        : "Late"
      : c.closed
        ? "Closed"
        : now >= c.deadline
          ? "Overdue"
          : c.deadline - now <= 600000
            ? "At risk"
            : "Pending";
  const priority = (c: Case) =>
    c.closed
      ? 0
      : (c.contact
          ? 0
          : now >= c.deadline
            ? 65
            : c.deadline - now < 600000
              ? 50
              : 15) +
        Math.min(c.attempt * 7, 24) +
        (c.reply ? 12 : 0) +
        (["Human", "Verification", "Action required"].includes(c.stage)
          ? 45
          : 0);
  const val = (c: Case, k: string) =>
    String(
      k === "attention"
        ? ["Overdue", "At risk"].includes(sla(c)) || c.stage === "Human"
          ? "Needs attention"
          : "Other"
        : k === "date"
          ? date(c.at)
          : k === "priority"
            ? priority(c) >= 70
              ? "High"
              : "Normal"
            : k === "sla"
              ? sla(c)
              : k === "resolution"
                ? c.closed
                  ? Math.round((c.closed - c.at) / 3600000) + " h"
                  : "Open"
                : c[k as keyof Case],
    );
  const f = rows
    .filter(
      (c) =>
        Object.entries(filters).every(([k, v]) => !v || val(c, k) === v) &&
        (!q ||
          [c.awb, c.city, c.brand, fmt(c.reason)]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase())) &&
        (tab !== 4 || c.reason === "ADDRESS_ISSUE") &&
        (tab !== 6 || c.stage === "Human"),
    )
    .sort((a, b) =>
      sort === "Newest"
        ? b.at - a.at
        : sort === "Oldest"
          ? a.at - b.at
          : priority(b) - priority(a) || a.deadline - b.deadline,
    );
  const n = f.length,
    workspace = [1, 2, 4, 5, 6].includes(tab),
    limit = workspace ? 12 : 8,
    visible = f.slice(page * limit, (page + 1) * limit),
    c = f.find((r) => r.id === id) || visible[0],
    cid = workspace ? c?.id : "",
    path = "case" + src + "&id=" + cid;
  useEffect(() => {
    L(undefined);
    V("");
    U("reply");
    if (!cid) return;
    let active = true;
    const load = () =>
      api(path)
        .then((x) => active && L(x))
        .catch((e) => A(e.message));
    load();
    const t = setInterval(() => {
      if (!document.hidden) load();
    }, 30000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [cid]);
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [detail?.messages.length, cid]);
  function reset() {
    F({});
    Q("");
    P(0);
    I("");
  }
  function nav(t: number, r?: Case) {
    T(t);
    M(false);
    if (!r) reset();
    else {
      P(Math.floor(f.indexOf(r) / 12));
      I(r.id);
    }
    H(false);
    A("");
    W("");
    setEngine("");
    window.scrollTo(0, 0);
  }
  async function act(target: string, body: any) {
    B(true);
    A("");
    try {
      const result = await api(target, body);
      if (target === path) {
        I(cid!);
        L(result);
        V("");
      } else A("Saved successfully");
      await refresh();
    } catch (e: any) {
      A(e.message);
    } finally {
      B(false);
    }
  }
  const op = (op: string, extra = {}) => act(path, { op, text, ...extra });
  const pager = (
    <footer>
      <small>
        {n
          ? num(page * limit + 1) +
            "–" +
            num(Math.min(n, (page + 1) * limit)) +
            " of " +
            num(n)
          : "No cases"}
      </small>
      <div>
        <Btn
          disabled={!page}
          onClick={() => {
            I("");
            P(page - 1);
          }}
        >
          <ChevronLeft />
        </Btn>
        <Btn
          disabled={(page + 1) * limit >= n}
          onClick={() => {
            I("");
            P(page + 1);
          }}
        >
          <ChevronRight />
        </Btn>
      </div>
    </footer>
  );
  const filter = (k: string) => (
    <select
      key={k}
      aria-label={k}
      value={filters[k] || ""}
      onChange={(e) => {
        P(0);
        I("");
        F({ ...filters, [k]: e.target.value });
      }}
    >
      <option value="">All {k === "date" ? "dates" : k}</option>
      {[...new Set(rows.map((r) => val(r, k)))].sort().map((v) => (
        <option key={v} value={v}>
          {fmt(v)}
        </option>
      ))}
    </select>
  );
  const search = (
    <label className="search">
      <Search />
      <input
        placeholder="Search AWB, brand, city"
        value={q}
        onChange={(e) => {
          Q(e.target.value);
          I("");
          P(0);
        }}
      />
    </label>
  );
  const order = (
    <select
      aria-label="Sort"
      value={sort}
      onChange={(e) => {
        O(e.target.value);
        P(0);
        I("");
      }}
    >
      {["Priority", "Newest", "Oldest"].map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
  const badge = (r: Case) => (
    <span className={"pill " + sla(r).replace(" ", "")}>{sla(r)}</span>
  );
  const rd = group(f, (r) => r.reason).map((g) => ({
    ...g,
    name: fmt(g.name),
  }));
  const trend = group(f, (r) => date(r.at))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => ({
      ...g,
      name: new Date(g.name).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      }),
    }));
  const active = f.filter((r) => !r.closed),
    contact = f.filter((r) => r.contact).length,
    replies = f.filter((r) => r.reply).length,
    writes = f.filter((r) => r.execution === "Verified").length,
    verified = f.filter(rescued).length;
  const risk = f.filter((r) => ["Overdue", "At risk"].includes(sla(r))),
    human = active.filter((r) => r.stage === "Human"),
    cost = f.reduce((a, r) => a + (r.cost || 0), 0),
    recorded = f.some((r) => r.cost != null),
    per = verified && recorded ? "₹" + num(cost / verified) : "—";
  const scenario = f.filter(
      (r) => attempt === "All" || String(r.attempt) === attempt,
    ),
    volume =
      scenario.length + (rem ? scenario.filter((r) => !r.reply).length : 0);
  const ctx = detail?.context || {},
    health = data?.health || {},
    groups = group(f, (r) => val(r, groupBy));
  const savings = f
    .filter(rescued)
    .reduce(
      (a, r) =>
        a +
        ((data.brands.find((b: any) => b.brand === r.brand)?.rto ?? 175) *
          incremental) /
          100,
      0,
    );

  const hourly = Array.from({ length: 24 }, (_, hour) => ({
    name: String(hour).padStart(2, "0") + ":00",
    value: 0,
  }));
  f.forEach(
    (item) => hourly[new Date(item.at + 19800000).getUTCHours()].value++,
  );
  const daily = bucket === "Day";
  const bars = daily ? trend : hourly;
  const peak = Math.max(0, ...bars.map((x) => x.value));
  const second = f.filter((r) => r.attempt >= 2).length;
  const cities = new Set(f.map((r) => r.city)).size;
  const pct = (count: number) =>
    n ? num(Math.round((count * 1000) / n) / 10) + "%" : "—";

  const checkpoint = data?.checkpoint?.due;
  const synced = checkpoint && now - checkpoint < 95 * 60000;
  async function queryDesk(text: string) {
    if (!text.trim()) return;
    W("Checking the selected cases…");
    setEngine("");
    try {
      const response = await api("interpret", { text });
      W(ask(response.intent === "other" ? text : response.intent));
      setEngine(
        response.engine +
          (response.intent === "other"
            ? " · keyword fallback"
            : " · " + response.intent),
      );
    } catch {
      W(ask(text));
      setEngine("Keyword fallback");
    }
  }
  function ask(s: string) {
    const sample = (g: Case[]) =>
      num(g.length) +
      " cases. " +
      g
        .slice(0, 8)
        .map((r) => r.awb)
        .join(", ");
    if (/sla|breach|urgent/i.test(s)) return sample(risk);
    if (/address/i.test(s))
      return sample(active.filter((x) => x.reason === "ADDRESS_ISSUE"));
    if (/human|operator/i.test(s)) return sample(human);
    if (/cost|spend/i.test(s))
      return recorded
        ? "Recorded spend ₹" + num(cost) + ". Per verified rescue " + per
        : "No costs recorded.";
    if (/yesterday|increase/i.test(s)) {
      const a = f.filter((x) => date(x.at) === date(now - 86400000)),
        b = f.filter((x) => date(x.at) === date(now - 172800000));
      return (
        "Yesterday " +
        a.length +
        " events vs " +
        b.length +
        " the day before. Leading reason was " +
        (reasons[group(a, (x) => x.reason)[0]?.name] || "unavailable") +
        ". Counts alone cannot establish cause."
      );
    }
    if (/rate|reason/i.test(s)) {
      const g = [...rd].sort(
        (a, b) => b.rescues / b.value - a.rescues / a.value,
      )[0];
      return verified
        ? g.name +
            " leads with " +
            g.rescues +
            " deliveries in " +
            g.value +
            " cases."
        : "No verified rescues yet.";
    }
    return "Ask about SLA, address corrections, human review, cost, yesterday or recovery rate.";
  }
  return (
    <div className={"shell " + (drawer ? "open" : "")}>
      <aside>
        <div className="logo">
          <span>
            <Route size={22} />
          </span>
          Recover<span>OS</span>
          <button onClick={() => M(false)}>
            <X />
          </button>
        </div>
        <nav>
          {names.map((name, i) => {
            const Icon = icons[i];
            return (
              <div key={i}>
                {[0, 3, 7, 10].includes(i) && (
                  <small>
                    {
                      (
                        {
                          0: "Workspace",
                          3: "Recovery",
                          7: "Insights",
                          10: "System",
                        } as any
                      )[i]
                    }
                  </small>
                )}
                <button
                  className={tab === i ? "active" : ""}
                  onClick={() => nav(i)}
                >
                  <Icon />
                  {
                    [
                      "Overview",
                      "NDR queue",
                      "Conversations",
                      "Performance",
                      "Address review",
                      "Decision ledger",
                      "Human review",
                      "Economics",
                      "Policy simulator",
                      "AI copilot",
                      "Integration health",
                      "Brand policies",
                      "Settings",
                    ][i]
                  }
                  {i === 1 && <em>{num(rows.length)}</em>}
                </button>
              </div>
            );
          })}
        </nav>
        <div className="profile">
          <b>OP</b>
          <div>
            Operations desk<small>Operator</small>
          </div>
        </div>
      </aside>
      <main>
        <div className="top">
          <button onClick={() => M(true)}>
            <Menu />
          </button>
          <span>Workspace</span>
          <ChevronRight />
          {names[tab]}
          <div className="spacer" />
          <button className="syncFlag" onClick={() => nav(10)}>
            <i className={synced ? "ok" : ""} />
            {data?.poll
              ? synced
                ? "Polling active"
                : "Checking sync"
              : "Manual sync"}
          </button>
          <button className="askAI" onClick={() => nav(9)}>
            <Sparkles />
            Ask copilot
          </button>
          <label className="source">
            <i className={source} />
            <select
              aria-label="Data source"
              value={source}
              onChange={(e) => {
                sessionStorage.setItem("recover-source", e.target.value);
                S(e.target.value);
                reset();
                A("");
                W("");
              }}
            >
              <option value="pilot">Pilot dataset</option>
              <option disabled={!data?.live} value="live">
                TMS sandbox
              </option>
            </select>
          </label>
          <Btn
            aria-label="Refresh"
            disabled={refreshing}
            className={refreshing ? "refreshing" : ""}
            onClick={async () => {
              setRefreshing(true);
              await refresh();
              setRefreshing(false);
            }}
          >
            <RefreshCw />
          </Btn>
        </div>
        <section>
          <header className="heading">
            <div>
              <h1>{tab === 0 ? "Operations overview" : names[tab]}</h1>
              <small>
                {source === "pilot"
                  ? "Pilot data · Simulated actions"
                  : "Sandbox · Actions update the test tenant"}{" "}
                · IST
              </small>
            </div>
            {tab < 10 && (
              <div className="row">
                <label className="datecontrol">
                  <CalendarDays />
                  {filter("date")}
                </label>
                <Btn onClick={() => H(!show)}>
                  <SlidersHorizontal /> Filters{" "}
                  {Object.values(filters).filter(Boolean).length || ""}
                </Btn>
              </div>
            )}
          </header>
          {show && (
            <article className="row filters">
              {[
                "brand",
                "city",
                "reason",
                "attempt",
                "language",
                "courier",
                "stage",
                "attention",
                "priority",
                "sla",
              ].map(filter)}
              <Btn onClick={reset}>Reset</Btn>
            </article>
          )}
          {notice.startsWith("Sign in") && (
            <a href="/api/unlock">Sign in to RecoverOS →</a>
          )}
          {notice && (
            <button className="notice" onClick={() => A("")}>
              {notice} ×
            </button>
          )}
          {data?.source !== source ? (
            <article>Loading shipment data…</article>
          ) : (
            <>
              {!n && tab < 10 && (
                <article>
                  No matching cases. <Btn onClick={reset}>Clear filters</Btn>{" "}
                  {source === "live" && (
                    <Btn disabled={busy} onClick={() => act("sync", {})}>
                      Sync next page
                    </Btn>
                  )}
                </article>
              )}
              {tab === 0 && (
                <>
                  <div className="metrics">
                    {[
                      {
                        name: "Total NDRs",
                        value: n,
                        sub:
                          num(new Set(f.map((x) => x.brand)).size) +
                          " brands · " +
                          num(cities) +
                          " cities",
                        icon: Package,
                        color: "#fff",
                        go: () => {
                          T(1);
                          P(0);
                        },
                      },
                      {
                        name: "Repeat attempts",
                        value: second,
                        sub: pct(second) + " of cases",
                        icon: RefreshCw,
                        color: "#7952df",
                        go: () => {
                          G("attempt");
                          T(3);
                        },
                      },
                      {
                        name: "Needs attention",
                        value:
                          risk.length +
                          human.filter((r) => !risk.includes(r)).length,
                        sub:
                          num(risk.length) +
                          " SLA alerts · " +
                          num(human.length) +
                          " for review",
                        icon: Timer,
                        color: "#dc8615",
                        go: () => {
                          T(1);
                          P(0);
                          H(true);
                          F({ ...filters, attention: "Needs attention" });
                          I("");
                          O("Priority");
                        },
                      },
                      {
                        name: "Verified rescues",
                        value: verified,
                        sub:
                          num(writes) +
                          " verified TMS action" +
                          (writes === 1 ? "" : "s"),
                        icon: ShieldCheck,
                        color: "#099980",
                        go: () => {
                          T(7);
                        },
                      },
                    ].map(
                      ({ name, value, sub, icon: Icon, color, go }, index) => (
                        <button key={name} className="metric" onClick={go}>
                          <div>
                            <i
                              style={{
                                background: color + (index ? "15" : "24"),
                                color,
                              }}
                            >
                              <Icon />
                            </i>
                            {name}
                            <ArrowUpRight />
                          </div>
                          <strong>{num(value)}</strong>
                          <small>{sub}</small>
                        </button>
                      ),
                    )}
                  </div>
                  <div className="charts">
                    <article className="volume">
                      <header>
                        <div>
                          <h3>Failed delivery attempts</h3>
                          <small>
                            {daily ? "Daily totals" : "By hour of day · IST"}
                          </small>
                        </div>
                        <div className="segment">
                          {["Hour", "Day"].map((x) => (
                            <button
                              key={x}
                              aria-pressed={x === bucket}
                              onClick={() => setBucket(x)}
                            >
                              {x}
                            </button>
                          ))}
                        </div>
                      </header>
                      <ResponsiveContainer width="100%" height={204}>
                        <BarChart
                          data={bars}
                          margin={{ left: -17, right: 6, top: 8, bottom: 2 }}
                          barCategoryGap="17%"
                        >
                          <CartesianGrid
                            vertical={false}
                            strokeDasharray="4 4"
                            stroke="#e9ecf3"
                          />
                          <XAxis
                            dataKey="name"
                            interval={daily ? "preserveStartEnd" : 3}
                            tickFormatter={(x: string) =>
                              daily ? x : x.slice(0, 2)
                            }
                            axisLine={false}
                            tickLine={false}
                            tickMargin={9}
                            tick={{ fill: "#7b859a" }}
                          />
                          <YAxis
                            allowDecimals={false}
                            width={54}
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "#7b859a" }}
                          />
                          <Tooltip
                            cursor={{ fill: "#f1effe" }}
                            contentStyle={{
                              borderRadius: 10,
                              border: "1px solid #e3e6ee",
                            }}
                          />
                          <Bar
                            name="NDRs"
                            dataKey="value"
                            radius={[4, 4, 1, 1]}
                            maxBarSize={46}
                            isAnimationActive={false}
                          >
                            {bars.map((x, i) => (
                              <Cell
                                key={i}
                                fill={x.value === peak ? "#5234ce" : "#9b88f5"}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </article>
                    <article className="breakdown">
                      <header>
                        <div>
                          <h3>Failure reasons</h3>
                          <small>Share of selected cases</small>
                        </div>
                        {filters.reason && (
                          <Btn onClick={() => F({ ...filters, reason: "" })}>
                            Clear
                          </Btn>
                        )}
                      </header>
                      <div className="donut">
                        <div>
                          <ResponsiveContainer width="100%" height={182}>
                            <PieChart>
                              <Pie
                                data={rd}
                                innerRadius="71%"
                                outerRadius="95%"
                                dataKey="value"
                                paddingAngle={2.6}
                                cornerRadius={3}
                                stroke="none"
                                startAngle={90}
                                endAngle={-270}
                                isAnimationActive={false}
                              >
                                {rd.map((v, i) => (
                                  <Cell key={v.name} fill={colors[i]} />
                                ))}
                              </Pie>
                              <Tooltip />
                            </PieChart>
                          </ResponsiveContainer>
                          <strong>
                            {num(n)}
                            <small>Cases</small>
                          </strong>
                        </div>
                        <div>
                          {rd.map((g, i) => (
                            <button
                              key={g.name}
                              title="Filter by this reason"
                              onClick={() => {
                                F({
                                  ...filters,
                                  reason: Object.keys(reasons).find(
                                    (k) => reasons[k] === g.name,
                                  )!,
                                });
                                P(0);
                                H(true);
                              }}
                            >
                              <i style={{ background: colors[i] }} />
                              {g.name}
                              <b>{pct(g.value)}</b>
                              <span>{num(g.value)}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </article>
                  </div>
                  <article className="gridtable">
                    <header>
                      <h3>Priority queue</h3>
                      {search}
                      {order}
                      <Btn
                        variant="default"
                        onClick={() => {
                          T(1);
                          P(0);
                          I("");
                        }}
                      >
                        Open queue <ArrowRight />
                      </Btn>
                    </header>
                    <div className="scroll">
                      <table>
                        <thead>
                          <tr>
                            {[
                              "Shipment",
                              "Brand",
                              "City",
                              "Failure reason",
                              "Attempt",
                              "First contact",
                              "Status",
                              "",
                            ].map((t) => (
                              <th key={t}>{t}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {visible.map((r) => (
                            <tr key={r.id} onClick={() => nav(1, r)}>
                              <td>
                                <button>{r.awb}</button>
                              </td>
                              <td>
                                <span
                                  className="brandMark"
                                  style={{
                                    background:
                                      colors[r.brand.charCodeAt(0) % 5] + "19",
                                    color: colors[r.brand.charCodeAt(0) % 5],
                                  }}
                                >
                                  {r.brand[0]}
                                </span>
                                {r.brand}
                              </td>
                              <td>{r.city}</td>
                              <td>
                                <i
                                  className="reasonDot"
                                  style={{
                                    background:
                                      colors[
                                        rd.findIndex(
                                          (g) => g.name === fmt(r.reason),
                                        )
                                      ],
                                  }}
                                />
                                {fmt(r.reason)}
                              </td>
                              <td>#{r.attempt}</td>
                              <td>{badge(r)}</td>
                              <td>
                                <span className="stateTag">{r.stage}</span>
                              </td>
                              <td>
                                <ChevronRight />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {pager}
                  </article>
                </>
              )}
              {workspace && c && (
                <div className="workspace">
                  <article className="queue">
                    {search}
                    <header>
                      <h3>{num(n)} cases</h3>
                      {order}
                    </header>
                    <div>
                      {visible.map((r) => (
                        <button
                          key={r.id}
                          className={r.id === cid ? "chosen" : ""}
                          onClick={() => I(r.id)}
                        >
                          <b>{r.awb}</b>
                          <small>
                            {r.brand} · {r.city}
                          </small>
                          <div>
                            {fmt(r.reason)} {badge(r)}
                          </div>
                          <small>
                            {r.stage} · {priority(r) >= 70 ? "High" : "Normal"}{" "}
                            priority
                          </small>
                        </button>
                      ))}
                    </div>
                    {pager}
                  </article>
                  <article className="chat">
                    <header>
                      <div>
                        <h3>{c.awb}</h3>
                        <small>
                          {c.brand} · {c.city} · {c.stage}
                        </small>
                      </div>
                      <div className="row">
                        {!!c.contact && (
                          <a
                            className="text-violet-700"
                            target="_blank"
                            rel="noreferrer"
                            href={"/chat#" + cid}
                          >
                            Customer chat ↗
                          </a>
                        )}
                        <Btn onClick={() => T(tab === 5 ? 1 : 5)}>
                          {tab === 5 ? "Chat" : "Ledger"}
                          <History />
                        </Btn>
                      </div>
                    </header>
                    {!detail ? (
                      "Loading…"
                    ) : tab === 5 ? (
                      <div className="ledger">
                        {detail.timeline.map((l: any) => (
                          <div key={l.id}>
                            <small>
                              #{l.id} · {stamp(l.at)} · {l.actor}
                            </small>
                            <h4>{l.event}</h4>
                            {l.evidence}
                            <small>
                              {l.previous} → {l.stage}
                            </small>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <>
                        <div className="thread" ref={chat}>
                          {!detail.messages.length && (
                            <div className="empty">
                              <MessagesSquare />
                              <h3>Ready for first contact</h3>
                              <p>Start a web chat in the preferred language.</p>
                              <Btn
                                variant="default"
                                disabled={busy || !!c.closed}
                                onClick={() => op("start")}
                              >
                                Start conversation
                              </Btn>
                            </div>
                          )}
                          {detail.messages.map((m: any) => (
                            <div key={m.id} className={"bubble " + m.actor}>
                              <small>
                                {m.actor} · {stamp(m.at)}
                              </small>
                              {m.text}
                            </div>
                          ))}
                        </div>
                        {c.closed ? (
                          <footer>Conversation closed · {c.stage}</footer>
                        ) : (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              op(mode);
                            }}
                          >
                            <select
                              value={mode}
                              onChange={(e) => U(e.target.value)}
                            >
                              <option value="reply">Customer reply</option>
                              {c.owner !== "Assistant" && (
                                <>
                                  <option value="send">Operator reply</option>
                                  <option value="propose">
                                    Correct proposal
                                  </option>
                                </>
                              )}
                            </select>
                            <div className="row">
                              <input
                                required
                                value={text}
                                onChange={(e) => V(e.target.value)}
                                placeholder={
                                  mode === "propose"
                                    ? "New slot or full address"
                                    : "Type a message…"
                                }
                              />
                              <Btn
                                aria-label="Send"
                                variant="default"
                                disabled={busy}
                              >
                                <Send />
                              </Btn>
                            </div>
                          </form>
                        )}
                      </>
                    )}
                  </article>
                  <article className="info">
                    <h3>Shipment details</h3>
                    {pair("Failure", fmt(c.reason))}
                    {pair("Attempt", c.attempt)}
                    {pair("Payment", c.mode)}
                    {pair("Language", ctx.lang || c.language)}
                    {pair("Attempted", stamp(c.at))}
                    {pair("Received", stamp(c.received))}
                    {pair("Deadline", stamp(c.deadline))}
                    {pair("First contact", stamp(c.contact))}
                    {pair(
                      "SLA",
                      c.contact
                        ? sla(c)
                        : Math.ceil((c.deadline - now) / 60000) +
                            " min remaining",
                    )}
                    <div className="intel">
                      <h4>
                        <Sparkles /> Decision summary
                      </h4>
                      {pair("Intent", ctx.intent)}
                      {ctx.confidence && pair("Interpretation", ctx.confidence)}
                      {pair(
                        "Next step",
                        c.closed
                          ? "Complete"
                          : c.stage === "Human"
                            ? "Review chat"
                            : c.stage === "Monitoring"
                              ? "Check delivery"
                              : ctx.ready
                                ? "Confirm " + ctx.proposal
                                : c.contact
                                  ? "Await reply"
                                  : "Contact customer",
                      )}
                      {pair("Missing", ctx.missing?.join(", ") || "—")}
                      {pair(
                        "Validation",
                        ctx.ready ? "Eligible" : "No approval",
                      )}
                      {pair("Execution", c.execution)}
                      {Object.entries(ctx.fields || {}).map(([k, v]) =>
                        pair(k, v),
                      )}
                      <small>
                        Priority {priority(c)} · {sla(c)} · attempt {c.attempt}
                        {c.reply ? " · replied" : ""} · {c.stage}
                      </small>
                    </div>
                    {pair("Owner", c.owner)}
                    {!c.closed && (
                      <div className="row">
                        <Btn
                          variant="default"
                          disabled={busy}
                          onClick={() => {
                            U("reply");
                            op(
                              c.owner === "Assistant" || c.owner === "Ops"
                                ? "take"
                                : "resume",
                            );
                          }}
                        >
                          {c.owner === "Operator" ? "Resume AI" : "Take over"}
                        </Btn>
                        {c.owner !== "Assistant" && (
                          <>
                            <Btn
                              disabled={busy || !ctx.ready}
                              onClick={() => op("approve")}
                            >
                              Approve & ask
                            </Btn>
                            <Btn disabled={busy} onClick={() => op("reject")}>
                              Reject
                            </Btn>
                          </>
                        )}
                        <Btn disabled={busy} onClick={() => op("close")}>
                          Close
                        </Btn>
                        {source === "live" && (
                          <Btn disabled={busy} onClick={() => op("refresh")}>
                            Check TMS
                          </Btn>
                        )}
                      </div>
                    )}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        op("cost", {
                          category,
                          cost: Number(
                            new FormData(e.currentTarget).get("cost"),
                          ),
                        });
                      }}
                    >
                      <small>Record expense in ₹</small>
                      <div className="row">
                        <select
                          value={category}
                          onChange={(e) => Z(e.target.value)}
                        >
                          {["Messaging", "Model", "Voice", "Human"].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                        <input
                          type="number"
                          name="cost"
                          min="0"
                          step=".01"
                          required
                        />
                        <Btn disabled={busy}>Add</Btn>
                      </div>
                    </form>
                  </article>
                </div>
              )}
              {tab === 3 && (
                <div className="two">
                  <article>
                    <h3>Recovery funnel</h3>
                    {pair("Events", n)}
                    {pair("Contacted", contact)}
                    {pair(
                      "Awaiting customer",
                      active.filter((r) => r.stage === "Waiting").length,
                    )}
                    {pair("Customer replied", replies)}
                    {pair("Verified writes", writes)}
                    {pair("Verified delivery", verified)}
                    {pair(
                      "Awaiting verification",
                      f.filter((r) => r.stage === "Verification").length,
                    )}
                    <select value={groupBy} onChange={(e) => G(e.target.value)}>
                      {[
                        "reason",
                        "brand",
                        "language",
                        "city",
                        "attempt",
                        "resolution",
                        "owner",
                        "stage",
                      ].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </article>
                  <article>
                    <h3>Performance by {groupBy}</h3>
                    {groups.map((g) => (
                      <div className="bar" key={g.name}>
                        {pair(
                          fmt(g.name),
                          num(g.value) +
                            " cases · " +
                            num((g.rescues / g.value) * 100) +
                            "% rescued",
                        )}
                        <progress value={g.value} max={groups[0].value} />
                      </div>
                    ))}
                  </article>
                </div>
              )}
              {tab === 7 && (
                <div className="two">
                  <article>
                    <h3>Recovery cost</h3>
                    <h1>{per}</h1>
                    <small>Per verified rescue · target below ₹10</small>
                    {pair(
                      "Verified rescue rate",
                      n ? num((100 * verified) / n) + "%" : "—",
                    )}
                    {pair(
                      "Recorded expenses",
                      recorded ? "₹" + num(cost) : "Unreported",
                    )}
                    {pair(
                      "Per contact",
                      recorded && contact ? "₹" + num(cost / contact) : "—",
                    )}
                    {pair(
                      "Per two-way chat",
                      recorded && replies ? "₹" + num(cost / replies) : "—",
                    )}
                    {["Model", "Messaging", "Voice", "Human"].map((k) =>
                      pair(
                        k,
                        "₹" +
                          num(
                            data.costs
                              .filter(
                                (a: any) =>
                                  a.category === k &&
                                  f.some((r) => r.id === a.cid),
                              )
                              .reduce((t: number, a: any) => t + a.cost, 0),
                          ),
                      ),
                    )}
                    <small>
                      Manual expense coverage{" "}
                      {f.filter((r) => r.cost !== null).length} of {n} cases.
                    </small>
                  </article>
                  <article>
                    <h3>Estimated avoided returns</h3>
                    <p>
                      Choose an incremental share of verified rescues. Freight
                      defaults to ₹175 per return unless configured by brand.
                    </p>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={incremental}
                      onChange={(e) => Inc(+e.target.value)}
                    />
                    {pair("Assumed incremental share", incremental + "%")}
                    {pair("Avoided cost", "₹" + num(savings))}
                    {pair(
                      "Net benefit",
                      recorded ? "₹" + num(savings - cost) : "—",
                    )}
                    <small>
                      Scenario only. A holdout group is required to measure
                      incremental impact.
                    </small>
                  </article>
                </div>
              )}
              {tab === 8 && (
                <div className="two">
                  <article>
                    <h3>Scenario inputs</h3>
                    {pair(
                      "Attempt",
                      <select
                        value={attempt}
                        onChange={(e) => K(e.target.value)}
                      >
                        {[
                          "All",
                          ...new Set(rows.map((r) => String(r.attempt))),
                        ].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>,
                    )}
                    {pair(
                      "Delay in minutes",
                      <input
                        type="number"
                        value={delay}
                        onChange={(e) => Y(Math.max(0, +e.target.value))}
                      />,
                    )}
                    {pair(
                      "One reminder",
                      <input
                        type="checkbox"
                        checked={rem}
                        onChange={(e) => R(e.target.checked)}
                      />,
                    )}
                    {pair(
                      "₹ per message",
                      <input
                        type="number"
                        step=".01"
                        value={rate}
                        onChange={(e) => C(Math.max(0, +e.target.value))}
                      />,
                    )}
                  </article>
                  <article>
                    <h3>Hypothetical workload</h3>
                    {pair("Affected cases", scenario.length)}
                    {pair(
                      "First contacts after SLA",
                      delay > 30 ? scenario.length : 0,
                    )}
                    {pair("Messages", volume)}
                    {pair(
                      "Reviews if silence persists",
                      scenario.filter((r) => !r.reply).length,
                    )}
                    {pair("Message spend", "₹" + num(volume * rate))}
                    <p>
                      Uses observed replies and assumes outreach starts at
                      failure. No forecast of delivery success.
                    </p>
                  </article>
                </div>
              )}
              {tab === 9 && (
                <article className="copilot">
                  <Bot />
                  <h2>Ask about {num(n)} cases</h2>
                  <p>Read-only answers from the current selection.</p>
                  <div className="row">
                    {[
                      "Which cases are near SLA?",
                      "Unresolved address issues",
                      "Human review",
                      "Cost per rescue",
                      "Highest recovery rate",
                      "What changed yesterday?",
                    ].map((x) => (
                      <Btn
                        key={x}
                        onClick={() => {
                          J(x);
                          queryDesk(x);
                        }}
                      >
                        {x}
                      </Btn>
                    ))}
                  </div>
                  <form
                    className="row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      queryDesk(question);
                    }}
                  >
                    <input
                      value={question}
                      onChange={(e) => J(e.target.value)}
                      placeholder="Ask about the queue"
                    />
                    <Btn variant="default">Ask</Btn>
                  </form>
                  {answer && (
                    <div className="intel">
                      {answer}
                      {engine && <small className="block mt-3">{engine}</small>}
                    </div>
                  )}
                </article>
              )}
              {tab === 10 && (
                <div className="two">
                  <article>
                    <h3>Sandbox connection</h3>
                    {pair("Last success", stamp(health.last))}
                    {pair(
                      "HTTP success",
                      health.calls
                        ? num((health.success * 100) / health.calls) + "%"
                        : "—",
                    )}
                    {pair("Requests / minute", (health.rpm || 0) + " / 30")}
                    {pair(
                      "Polling",
                      data.poll ? "Scheduled every 15 min" : "Manual",
                    )}
                    {pair("Last saved sync", stamp(checkpoint))}
                    {pair("Inference", data.model || "Rules only")}
                    <p>
                      Checks the newest records first. Unchanged scans save a
                      checkpoint hourly.
                    </p>
                    {pair("Next page", data.job?.body || 1)}
                    <Btn
                      disabled={!data.live || busy}
                      onClick={() => act("sync", {})}
                    >
                      Sync next sandbox page
                    </Btn>
                  </article>
                  <article>
                    <h3>Execution · selected source</h3>
                    {[
                      "Pending",
                      "Uncertain",
                      "Conflict",
                      "Verified",
                      "Simulated",
                    ].map((k) =>
                      pair(k, rows.filter((r) => r.execution === k).length),
                    )}
                    {pair(
                      "Rejected",
                      rows.filter((r) => r.execution?.startsWith("Rejected"))
                        .length,
                    )}
                    {pair(
                      "Awaiting outcome",
                      rows.filter((r) => r.stage === "Monitoring").length,
                    )}
                  </article>
                </div>
              )}
              {tab === 11 && (
                <article>
                  <h3>Brand policies</h3>
                  <p>
                    Automatic outreach applies to newly synced sandbox cases.
                    Freight assumptions feed recovery economics.
                  </p>
                  {[...new Set(rows.map((r) => r.brand))].sort().map((b) => {
                    const a = data.brands.find((x: any) => x.brand === b);
                    return (
                      <form
                        className="brand row"
                        key={b}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          act("brand", {
                            brand: b,
                            rto: Number(f.get("rto")),
                            enabled: !!f.get("enabled"),
                          });
                        }}
                      >
                        <b>{b}</b>
                        <label>
                          Return ₹{" "}
                          <input
                            name="rto"
                            type="number"
                            required
                            min="0"
                            defaultValue={a?.rto ?? 175}
                          />
                        </label>
                        <label>
                          <input
                            name="enabled"
                            type="checkbox"
                            defaultChecked={a?.enabled !== 0}
                          />{" "}
                          Auto contact
                        </label>
                        <Btn disabled={busy}>Save</Btn>
                      </form>
                    );
                  })}
                </article>
              )}
              {tab === 12 && (
                <article>
                  <h3>Runtime settings</h3>
                  {pair(
                    "Evaluation endpoints",
                    data.eval ? "Enabled" : "Disabled",
                  )}
                  {pair(
                    "Extraction",
                    data.model ? "Rules + " + data.model : "Rules only",
                  )}
                  {pair("First contact", "30 min from failed attempt")}
                  {pair("Silence", "One reminder after 30 min, desk at 60 min")}
                  {pair("Time zone", "Asia / Kolkata")}
                  {pair("Storage", "Local SQLite")}
                  <p>
                    Change server flags in .env.local and restart. Use the
                    source selector above to switch datasets.
                  </p>
                </article>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
