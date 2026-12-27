"use client";
import { deskFetch, guest, clearDemo } from "./deskFetch";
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
  Send,
  ChevronLeft,
  Menu,
  X,
  Route,
  CalendarDays,
} from "lucide-react";
import { Button as Btn } from "./button";
import { Dashboard, Table, CaseReview, RiskDetails } from "./operations";
import { Policies, Lab, Views, Monitor } from "./research";
import { score, segments, rescued, duration } from "./metrics";
import { Bell, Radar, ClipboardCheck, Table2 } from "lucide-react";
import { Evidence, exportReport } from "./triage";
export type Case = {
  reminded: number;
  assigned: number;
  verifiedAt: number;
  deliveredAt: number;
  proof: number;
  category: string;
  costCategories: number;
  lastMessage: number;
  actionable: number;
  confirmed: number;
  acknowledged: number;
  accepted: number;
  intervened: number;
  lang: string;
  detected: string;
  flag: string;
  disputed: number;
  engine: string;
  ms: number;
  modelMs: number;
  verdict: string;
  arm: string;
  experiment: string;
  exposed: number;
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
  "Command center",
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
  "Risk radar",
  "AI quality monitor",
  "Experiment lab",
  "Shipment table",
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
  Radar,
  ClipboardCheck,
  FlaskConical,
  Table2,
];
const reasons: Record<string, string> = {
  CUSTOMER_NOT_REACHABLE: "Unreachable",
  ADDRESS_ISSUE: "Address issue",
  CUSTOMER_REFUSED: "Refused",
  FUTURE_DELIVERY_REQUESTED: "Future delivery",
  COD_NOT_READY: "COD not ready",
};
const fmt = (s: string) => reasons[s] || s,
  num = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
function median(values: number[]) {
  values.sort((a, b) => a - b);
  const n = values.length;
  return n
    ? Math.round(
        (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2,
      )
    : null;
}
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
  const r = await deskFetch(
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
  if (r.status === 503)
    throw Error(
      "Service unavailable. Retry shortly. If this persists, check private storage and deployment credentials.",
    );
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
  const [actor, filterActor] = useState("");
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
  const [engine, setEngine] = useState(""),
    [refreshing, setRefreshing] = useState(false);
  const src = "?source=" + source,
    chat = useRef<HTMLDivElement>(null);
  const sourceRef = useRef(source);
  sourceRef.current = source;
  useEffect(() => {
    if (!guest() && sessionStorage.getItem("recover-source") === "live") S("live");
    const shortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.querySelector<HTMLInputElement>(".top input")?.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const refresh = () =>
    api("overview" + src)
      .then((x) => {
        if (sourceRef.current !== source) return;
        if (
          x.live &&
          x.cloud &&
          !sessionStorage.getItem("recover-source") &&
          source === "pilot"
        ) {
          S("live");
          return;
        }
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
  const priority = (c: Case) => score(c, now);
  const val = (c: Case, k: string) =>
    String(
      k === "verification"
        ? rescued(c)
          ? "Delivered after verification"
          : c.accepted
            ? "Recovery write verified"
            : c.acknowledged
              ? "Acknowledged only"
              : c.execution === "Simulated"
                ? "Simulation"
                : "No verified recovery"
        : k === "execution"
          ? c.execution || "No write"
          : k === "owner" && c.owner === "Ops"
            ? "Unassigned"
            : k === "proof"
              ? c.proof
                ? "Remark available"
                : "No remark"
              : k === "language"
                ? c.lang || c.language
                : k === "category"
                  ? c.category || "Uncategorized"
                  : k === "attention"
                    ? ["Overdue", "At risk"].includes(sla(c)) ||
                      c.stage === "Human"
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
        Object.entries(filters).every(
          ([k, v]) =>
            !v ||
            (k === "segment"
              ? segments[v]?.(c, now)
              : k === "from"
                ? date(c.at) >= v
                : k === "to"
                  ? date(c.at) <= v
                  : val(c, k) === v),
        ) &&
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
    limit = 12,
    visible = f.slice(page * limit, (page + 1) * limit),
    c = rows.find((r) => r.id === id) || visible[0],
    cid = workspace ? c?.id : "",
    path = "case" + src + "&id=" + cid;
  const activePath = useRef(path);
  activePath.current = path;
  useEffect(() => {
    if (page && page * limit >= n) P(Math.max(0, Math.ceil(n / limit) - 1));
  }, [page, n]);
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
  function drill(segment: string) {
    F({ ...filters, segment });
    P(0);
    I("");
    T(16);
    window.scrollTo(0, 0);
  }
  const props = {
    economics: () => {
      T(7);
      P(0);
      I("");
    },
    f,
    now,
    source,
    nav,
    drill,
    sla,
    fmt,
    stamp,
    showChange: (reason: string, date: string) => {
      F({ ...filters, reason, date });
      P(0);
      I("");
      T(16);
    },
  };
  async function act(target: string, body: any) {
    B(true);
    A("");
    try {
      const result = await api(target, body);
      if (target === path) {
        if (activePath.current !== target) {
          await refresh();
          return;
        }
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
  const active = f.filter((r) => !r.closed),
    contact = f.filter((r) => r.contact).length,
    replies = f.filter((r) => r.reply).length,
    writes = f.filter((r) => r.execution === "Verified").length,
    verified = f.filter(rescued).length;
  const complete = f.length > 0 && f.every((r) => r.costCategories === 4);
  const expenseCases = new Map(f.map((r) => [r.id, r]));
  const expenses = (data?.costs || []).filter((item: any) =>
    expenseCases.has(item.cid),
  );
  const risk = f.filter((r) => ["Overdue", "At risk"].includes(sla(r))),
    human = active.filter((r) => r.stage === "Human"),
    cost = f.reduce((a, r) => a + (r.cost || 0), 0),
    recorded = f.some((r) => r.cost != null),
    per = verified && complete ? "₹" + num(cost / verified) : "—";
  const scenario = f.filter(
      (r) => attempt === "All" || String(r.attempt) === attempt,
    ),
    volume =
      scenario.length + (rem ? scenario.filter((r) => !r.reply).length : 0);
  const ctx = (detail?.cid === cid && detail?.context) || {},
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
          {[0, 1, 2, 5, 6, 4, 13, 14, 15, 3, 7, 8, 9, 10, 11, 12].map((i) => {
            const Icon = icons[i];
            return (
              <div key={i}>
                {[0, 13, 3, 10].includes(i) && (
                  <small>
                    {
                      (
                        {
                          0: "Workspace",
                          13: "Intelligence",
                          3: "Analytics",
                          10: "System",
                        } as any
                      )[i]
                    }
                  </small>
                )}
                <button
                  className={
                    tab === i || (i === 1 && tab === 16) ? "active" : ""
                  }
                  onClick={() => nav(i === 1 ? 16 : i)}
                >
                  <Icon />
                  {
                    [
                      "Command center",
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
                      "Risk radar",
                      "AI quality",
                      "Experiment lab",
                    ][i]
                  }
                  {i === 1 && <em>{num(rows.length)}</em>}
                </button>
              </div>
            );
          })}
        </nav>
        <button className="syncCard" onClick={() => nav(10)}>
          <i className={synced ? "ok" : ""} />
          <div>
            {data?.poll ? "TMS polling" : "Manual sync"}
            <small>
              {checkpoint
                ? "Checkpoint " + stamp(checkpoint)
                : "Integration health"}
            </small>
          </div>
        </button>
        <div className="profile">
          <b>OP</b>
          <div>
            Operations desk<small>Operator</small>
          </div>
        </div>
      </aside>
      <main>
        {(data?.guest || (notice && guest())) && (
          <section className="judgeBar">
            <strong>Interactive demo</strong>
            <span>{workspace ? "Use Customer reply with sample details only. Try STOP to opt out." : "20 sample shipments · Changes stay in this tab. TMS writes are simulated."}</span>
            {rows.length>0 && <button onClick={()=>{
              const demo=rows.find(r=>r.awb==="DEMO-1001" && !r.closed) || rows.find(r=>r.contact&&!r.closed) || rows[0];
              reset();nav(2,demo);P(0);U("reply");V("");
            }}>Try a conversation →</button>}
            <button onClick={clearDemo}>Reset demo</button>
          </section>
        )}
        <div className="top">
          <button onClick={() => M(true)}>
            <Menu />
          </button>
          <label className="search global">
            <Search />
            <input
              aria-label="Global search"
              placeholder="Search AWB, brand, city or failure reason"
              value={q}
              onChange={(e) => {
                Q(e.target.value);
                P(0);
                I("");
                if (!workspace && tab !== 16 && tab !== 0) T(16);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") drill("All");
              }}
            />
            <kbd>Ctrl K</kbd>
          </label>
          <div className="spacer" />
          <button
            aria-label="Action required"
            title="Action required"
            className="bell"
            onClick={() => {
              nav(16);
              F({ segment: "Action required" });
            }}
          >
            <Bell />
            {rows.some((r) => segments["Action required"](r, now)) && <i />}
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
              <option value="pilot">{data?.guest ? "Demo shipments" : "Pilot dataset"}</option>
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
          <button
            className="avatar"
            title="Operator settings"
            onClick={() => nav(12)}
          >
            OP
          </button>
        </div>
        <section>
          <header className="heading">
            <div>
              <h1>{tab === 0 ? "Command center" : names[tab]}</h1>
              <small>
                {source === "pilot"
                  ? data?.guest ? "Demo · Simulated writes" : "Pilot data · Simulated actions"
                  : "Sandbox · Actions update the test tenant"}{" "}
                · IST {data?.source === source && " · Refreshed " + stamp(now)}
              </small>
            </div>
            {(tab < 10 || tab > 12) && (
              <div className="row">
                {(tab === 0 || tab === 7 || tab === 16) && (
                  <Btn
                    disabled={!n}
                    onClick={() => exportReport(f, source, now)}
                  >
                    Export CSV
                  </Btn>
                )}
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
          {Object.values(filters).some(Boolean) && (
            <div className="row">
              {Object.entries(filters)
                .filter((x) => x[1])
                .map(([k, v]) => (
                  <button
                    className="askAI"
                    key={k}
                    onClick={() => {
                      F({ ...filters, [k]: "" });
                      P(0);
                    }}
                  >
                    {k} · {fmt(v)} ×
                  </button>
                ))}
              <button className="textLink" onClick={reset}>
                Clear filters
              </button>
            </div>
          )}
          {show && (
            <article className="row filters">
              {["from", "to"].map((k) => (
                <label key={k}>
                  {k}{" "}
                  <input
                    type="date"
                    value={filters[k] || ""}
                    onChange={(e) => {
                      P(0);
                      I("");
                      F({ ...filters, date: "", [k]: e.target.value });
                    }}
                  />
                </label>
              ))}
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
                "owner",
                "execution",
                "verification",
                "status",
                "proof",
                "mode",
                "category",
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
            <article>
              {notice ? (
                <>
                  <h3>Shipment data unavailable</h3>
                  <Btn
                    onClick={() => {
                      A("");
                      refresh();
                    }}
                  >
                    Retry loading
                  </Btn>
                </>
              ) : (
                "Loading shipment data…"
              )}
            </article>
          ) : (
            <>
              {!n && tab < 10 && !(workspace && c) && (
                <article>
                  No matching cases. <Btn onClick={reset}>Clear filters</Btn>{" "}
                  {source === "live" && (
                    <Btn disabled={busy} onClick={() => act("sync", {})}>
                      Sync next page
                    </Btn>
                  )}
                </article>
              )}
              {tab === 0 && n > 0 && <Dashboard {...props} />}
              {tab === 16 && (
                <article className="shipmentList">
                  <header>
                    <Views {...{ filters, F, P, I, source, reset }} />
                    {order}
                  </header>
                  <Table {...props} list={visible} full />
                  {pager}
                </article>
              )}
              {(tab === 13 || tab === 14) && (
                <Monitor
                  key={JSON.stringify([tab, filters, q, source])}
                  {...props}
                  quality={tab === 14}
                />
              )}
              {tab === 15 && <Lab {...props} {...{ data, act, src, busy }} />}
              {workspace && c && (
                <div className="workspace">
                  <article className="queue">
                    <button
                      className="textLink"
                      onClick={() => {
                        T(16);
                        I("");
                      }}
                    >
                      <Table2 />
                      Shipment table
                    </button>
                    {search}
                    <header>
                      <h3>
                        {num(n)} {n === 1 ? "case" : "cases"}
                      </h3>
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
                        {!!c.contact && !data?.guest && (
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
                    {!detail || detail.cid !== cid ? (
                      "Loading…"
                    ) : tab === 5 ? (
                      <div className="ledger">
                        {c.disputed === 1 && (
                          <b className="late">
                            Customer disputes the attempt · investigate
                          </b>
                        )}
                        <p>
                          Courier remark ·{" "}
                          {detail.remark || "Evidence unavailable"}
                        </p>
                        <select
                          aria-label="Ledger source"
                          value={actor}
                          onChange={(e) => filterActor(e.target.value)}
                        >
                          <option value="">All sources</option>
                          {Array.from(
                            new Set<string>(
                              detail.timeline.map((e: any) => e.actor),
                            ),
                          ).map((name) => (
                            <option key={name}>{name}</option>
                          ))}
                        </select>
                        {actor &&
                          !detail.timeline.some(
                            (e: any) => e.actor === actor,
                          ) && <p>No events from {actor} for this shipment.</p>}
                        {detail.timeline
                          .filter((l: any) => !actor || l.actor === actor)
                          .map((l: any) => (
                            <div
                              key={l.id}
                              className={
                                "entry " +
                                (l.actor === "TMS"
                                  ? "transport"
                                  : l.actor === "Customer"
                                    ? "incoming"
                                    : "")
                              }
                            >
                              <small>
                                #{l.id} · {stamp(l.at)} · {l.actor}
                              </small>
                              <h4>
                                {l.event === "Uncertain"
                                  ? "Awaiting verification"
                                  : l.event}
                              </h4>
                              {l.evidence?.startsWith("Message #")
                                ? detail.messages.find(
                                    (m: any) =>
                                      "Message #" + m.id === l.evidence,
                                  )?.text || l.evidence
                                : l.evidence}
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
                                disabled={
                                  busy ||
                                  !!c.closed ||
                                  c.owner !== "Assistant" ||
                                  c.stage === "Delayed"
                                }
                                onClick={() => op("start")}
                              >
                                {c.owner !== "Assistant"
                                  ? "Use operator reply"
                                  : c.stage === "Delayed"
                                    ? "Delayed by policy"
                                    : "Start conversation"}
                              </Btn>
                            </div>
                          )}
                          {detail.messages.map((m: any) => (
                            <div key={m.id} className={"bubble " + m.actor}>
                              <small>
                                #{m.id} · {m.actor} · {stamp(m.at)}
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
                                disabled={busy}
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
                    {detail?.cid === cid && (
                      <Evidence r={c} detail={detail} stamp={stamp} />
                    )}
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
                      c.contact || c.closed
                        ? sla(c)
                        : duration(
                            Math.ceil(Math.abs(c.deadline - now) / 60000),
                          ) + (c.deadline < now ? " overdue" : " remaining"),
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
                            : c.stage === "Verification"
                              ? "Reconcile with TMS"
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
                    {pair(
                      "Owner",
                      c.owner === "Ops" ? "Unassigned · desk" : c.owner,
                    )}
                    {detail?.assignment &&
                      pair(detail.assignment.name, detail.assignment.arm)}
                    {c.stage === "Verification" && !c.closed && (
                      <div>
                        <p>
                          Read the shipment first. If the write is missing,
                          retry only a valid instruction with the original key.
                        </p>
                        <Btn
                          disabled={busy || c.execution !== "Uncertain"}
                          onClick={() => op("reconcile")}
                        >
                          Reconcile & retry safely
                        </Btn>
                      </div>
                    )}
                    {!c.closed &&
                      !["Executing", "Verification"].includes(c.stage) && (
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
                    <RiskDetails r={c} now={now} />
                    {detail && (
                      <CaseReview key={cid} {...{ detail, op, busy, src }} />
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
                    <h3>Case outcomes</h3>
                    {pair("Events", n)}
                    {pair("Contacted", contact)}
                    {pair(
                      "Awaiting customer",
                      active.filter((r) => r.stage === "Waiting").length,
                    )}
                    {pair("Customer replied", replies)}
                    {pair("Cases with verified writes", writes)}
                    {pair("Closed", f.filter((r) => r.closed).length)}
                    {pair(
                      "Median failure to closure",
                      duration(
                        median(
                          f
                            .filter((r) => r.closed)
                            .map((r) => (r.closed - r.at) / 60000),
                        ),
                      ),
                    )}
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
                    <h3>Recorded operating costs</h3>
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
                      complete && contact ? "₹" + num(cost / contact) : "—",
                    )}
                    {pair(
                      "Per two-way chat",
                      complete && replies ? "₹" + num(cost / replies) : "—",
                    )}
                    {["Model", "Messaging", "Voice", "Human"].map((k) =>
                      pair(
                        k,
                        !expenses.some((a: any) => a.category === k)
                          ? "Unreported"
                          : "₹" +
                              num(
                                expenses
                                  .filter((a: any) => a.category === k)
                                  .reduce((t: number, a: any) => t + a.cost, 0),
                              ),
                      ),
                    )}
                    <small>
                      Manual expense coverage{" "}
                      {f.filter((r) => r.cost !== null).length} of {n} cases.
                      {f.filter((r) => r.costCategories === 4).length} fully
                      itemized. Unit costs require all four categories per case.
                      Record zero only for confirmed zero spend. Manual entries
                      may be incomplete.
                    </small>
                    {expenses.length > 0 && (
                      <details className="review">
                        <summary>Expense entries ({expenses.length})</summary>
                        {expenses.map((e: any) => (
                          <p key={e.id}>
                            <button
                              className="stepLink"
                              onClick={() => nav(1, expenseCases.get(e.cid))}
                            >
                              {expenseCases.get(e.cid)?.awb}
                            </button>{" "}
                            · {stamp(e.at)} · {e.category} · ₹
                            {e.cost.toFixed(2)}
                          </p>
                        ))}
                      </details>
                    )}
                  </article>
                  <article>
                    <h3>Scenario · avoided returns</h3>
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
                      complete && recorded ? "₹" + num(savings - cost) : "—",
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
                  <h2>
                    Ask about {num(n)} {n === 1 ? "case" : "cases"}
                  </h2>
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
                      data.poll
                        ? data.cloud
                          ? "Every 15 min · jitter possible"
                          : "Local worker"
                        : "Manual",
                    )}
                    {pair("Last saved sync", stamp(checkpoint))}
                    {pair(
                      "Runtime",
                      data.environment +
                        " · " +
                        (data.revision || "local build"),
                    )}
                    {pair("Rate limited · retained calls", health.limited ?? 0)}
                    {pair("5xx or transport errors", health.failed ?? 0)}
                    {pair(
                      "Checkpoint",
                      !checkpoint
                        ? "Unavailable"
                        : synced
                          ? "Current"
                          : "Check worker",
                    )}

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
              {tab === 11 && <Policies {...{ data, act, busy }} />}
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
                  {pair(
                    "Storage",
                    data.cloud
                      ? "Private Blob · SQLite snapshot"
                      : "Local SQLite",
                  )}
                  <p>Use the source selector above to switch datasets.</p>
                </article>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
