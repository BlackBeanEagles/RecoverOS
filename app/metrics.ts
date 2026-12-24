import type { Case } from "./page";
export const rescued = (r: Case) =>
  r.stage === "Delivered" &&
  !!r.accepted &&
  !!r.verifiedAt &&
  r.deliveredAt >= r.verifiedAt;
export const stages = [
  ["NDR received", "All failure events in this selection"],
  ["Contacted", "First web post recorded"],
  ["Responded", "Customer replied after contact"],
  ["Recovery intent", "Delivery, address or prepaid intent recorded"],
  ["Confirmed", "Explicit recovery confirmation in the ledger"],
  [
    "TMS accepted",
    "Acknowledged write or successful read-back after response loss",
  ],
  ["Delivery verified", "Matched recovery write and subsequent delivery"],
] as const;
export function depth(r: Case) {
  if (!r.contact) return 0;
  if (!r.reply || r.reply < r.contact) return 1;
  if (!r.actionable) return 2;
  if (!r.confirmed) return 3;
  if (!r.acknowledged) return 4;
  return rescued(r) ? 6 : 5;
}
export function progression(rows: Case[]) {
  const totals = stages.map(() => 0);
  for (const row of rows) for (let i = depth(row); i >= 0; i--) totals[i]++;
  return totals;
}
export const due = (r: Case, now: number) =>
  !r.contact && !r.closed && r.deadline <= now + 600000;
export const action = (r: Case) =>
  r.closed
    ? "View result"
    : r.disputed
      ? "Check dispute"
      : r.stage === "Verification"
        ? "Check TMS"
        : r.owner !== "Assistant"
          ? "Review case"
          : r.stage === "Delayed"
            ? "Check delay"
            : !r.contact
              ? "Start chat"
              : r.stage === "Monitoring"
                ? "Track outcome"
                : r.stage === "Executing"
                  ? "View write"
                  : r.flag
                    ? "Review reply"
                    : r.reply
                      ? "View reply"
                      : "Await reply";
export function factors(r: Case, now: number): [string, number][] {
  if (r.closed) return [];
  const list: [string, number][] = [];
  if (due(r, now))
    list.push(now >= r.deadline ? ["SLA overdue", 55] : ["Due within 10m", 40]);
  if (r.disputed) list.push(["Disputed attempt", 40]);
  if (r.attempt > 1)
    list.push(["Attempt " + r.attempt, Math.min(24, 8 * r.attempt)]);
  if (r.owner !== "Assistant") list.push(["Human review", 35]);
  if (
    ["Executing", "Verification"].includes(r.stage) ||
    r.execution === "Conflict"
  )
    list.push(["Check TMS", 45]);
  if (r.reason === "ADDRESS_ISSUE") list.push(["Address issue", 10]);
  if (r.flag === "Invalid PIN") list.push(["PIN rejected", 20]);
  if (r.reply && r.stage !== "Monitoring") list.push(["Customer replied", 12]);
  if (now - r.at > 86400000) list.push(["Older than 24h", 8]);
  return list;
}
export const score = (r: Case, now: number) =>
  factors(r, now).reduce((s, x) => s + x[1], 0);
export const segments: Record<string, (c: Case, now: number) => boolean> = {
  ...Object.fromEntries(
    stages.map(([label], i) => [
      "Funnel · " + label,
      (r: Case) => depth(r) >= i,
    ]),
  ),
  All: () => true,
  "Human review": (r) => r.owner === "Operator" && !r.closed,
  Unassigned: (r) => r.owner === "Ops" && !r.closed,
  Disputed: (r) => !!r.disputed,
  Responded: (r) => !!r.reply,
  "On time": (r) => !!r.contact && r.contact <= r.deadline,
  "SLA cohort": (r, n) => !!r.contact || r.deadline <= n,
  "Missing proof": (r) => !r.proof,
  "Unassigned high": (r, n) =>
    r.owner === "Ops" && !r.closed && score(r, n) >= 70,
  "At risk": due,
  "Late contact": (r) => !!r.contact && r.contact > r.deadline,
  Overdue: (r, n) => due(r, n) && r.deadline <= n,
  "Due soon": (r, n) => due(r, n) && r.deadline > n,
  Waiting: (r) => r.stage === "Waiting",
  "Action required": (r) =>
    !r.closed && ["Human", "Verification", "Action required"].includes(r.stage),
  Open: (r) => !r.closed,
  Replied: (r) => !!r.reply && !r.closed && r.stage !== "Monitoring",
  Address: (r) => !r.closed && r.reason === "ADDRESS_ISSUE",
  "Repeat attempts": (r) => !r.closed && r.attempt > 1,
  "Cash unavailable": (r) => !r.closed && r.reason === "COD_NOT_READY",
  Conflicts: (r) => r.execution === "Conflict" || r.stage === "Verification",
  Review: (r) =>
    !!(
      r.flag ||
      r.disputed ||
      r.stage === "Human" ||
      r.execution === "Conflict" ||
      r.verdict === "Incorrect" ||
      r.verdict === "Ambiguous"
    ),
  Recovered: rescued,
  Contacted: (r) => !!r.contact,
  Resolved: (r) => !!r.closed,
  "High risk": (r, n) => score(r, n) >= 70,
};
export const pct = (a: number, b: number) =>
  b ? +((100 * a) / b).toFixed(1) : null;
export const ratio = (a: number, b: number) => (b ? pct(a, b) + "%" : "—");
export const mean = (values: number[]) =>
  values.length
    ? +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)
    : null;
export const duration = (minutes: number | null) =>
  minutes === null
    ? "—"
    : minutes < 60
      ? minutes + "m"
      : minutes < 1440
        ? (minutes / 60).toFixed(1) + "h"
        : (minutes / 1440).toFixed(1) + "d";
export const day = (n: number) =>
  new Date(n + 19800000).toISOString().slice(0, 10);
export function stats(rows: Case[], now: number) {
  const n = rows.length,
    closed = rows.filter((r) => r.closed),
    verified = rows.filter(rescued).length,
    eligible = rows.filter((r) => r.contact || r.deadline <= now),
    contact = rows.filter((r) => r.contact).length,
    coverage = rows.filter((r) => r.cost != null).length;
  return {
    n,
    closed: closed.length,
    conflicts: rows.filter((r) => segments.Conflicts(r, now)).length,
    verified,
    coverage,
    contact,
    rate: pct(verified, n),
    sla: pct(
      eligible.filter((r) => r.contact && r.contact <= r.deadline).length,
      eligible.length,
    ),
    response: pct(rows.filter((r) => r.reply).length, n),
    reach: pct(contact, n),
    manual: rows.filter((r) => r.intervened).length,
    minutes: mean(
      closed.map((r) => Math.max(0, r.closed - r.received) / 60000),
    ),
    per:
      verified && rows.every((r) => r.costCategories === 4)
        ? "₹" +
          (rows.reduce((a, b) => a + Number(b.cost), 0) / verified).toFixed(2)
        : "—",
  };
}
