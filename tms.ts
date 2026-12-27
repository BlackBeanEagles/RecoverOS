import { run, one, secret, env } from "./db.ts";
const base = "https://d2fx6o52qv8n2b.cloudfront.net/v1";
const pause = (n: number) => new Promise((r) => setTimeout(r, n));
export class ApiError extends Error {
  code: number;
  constructor(code: number) {
    super("Transport " + code);
    this.code = code;
  }
}
export function delay(t: string) {
  const now = Date.now(),
    a = one(
      "SELECT count(*) n,min(at) first FROM integration_health WHERE tenant=? AND at>?",
      t,
      now - 60500,
    );
  return a.n >= 30 ? a.first + 60510 - now : 0;
}
export async function api(
  t: string,
  path: string,
  data?: unknown,
  key?: string,
) {
  for (let i = 0; i < 5; i++) {
    let ms;
    while ((ms = delay(t)) > 0) await pause(ms);
    const rid = run(
      "INSERT INTO integration_health VALUES(NULL,?,?,0,?)",
      t,
      Date.now(),
      data ? "POST" : "GET",
    ).lastInsertRowid;
    let status = 0,
      retry = 0;
    try {
      const res = await fetch(base + path, {
        headers: {
          Authorization: "Bearer " + secret(t),
          "Content-Type": "application/json",
          ...(key ? { "Idempotency-Key": key } : {}),
        },
        method: data ? "POST" : "GET",
        body: data ? JSON.stringify(data) : undefined,
        signal: AbortSignal.timeout(10000),
      });
      status = res.status;
      const after = res.headers.get("Retry-After");
      retry = after
        ? Math.max(
            0,
            Number.isFinite(+after)
              ? +after
              : (Date.parse(after) - Date.now()) / 1000,
          ) || 0
        : 0;
      if (res.ok) return (await res.json()) as any;
    } catch {
      status = 0;
    } finally {
      run("UPDATE integration_health SET code=? WHERE id=?", status, rid);
    }
    if (
      i === 4 ||
      status === 401 ||
      status === 403 ||
      (status !== 429 && (data || (status > 0 && status < 500)))
    )
      throw new ApiError(status);
    await pause(Math.max(retry * 1000, 400 * 2 ** i + Math.random() * 300));
  }
}
export const page = (t: string, n: number) =>
  api(t, "/ndr?status=open&per_page=50&page=" + n);
export async function lookup(t: string, awb: string) {
  const rows = await api(t, "/ndr?status=open&awb=" + encodeURIComponent(awb));
  const a = rows.data.find((x: any) => x.awb === awb);
  if (!a) throw Error("No open NDR");
  return a;
}
export function matches(kind: string, p: any, s: any) {
  switch (kind) {
    case "reattempt":
      return !!p.date && !!p.slot && !!s.next_attempt && s.next_attempt.date === p.date && s.next_attempt?.slot === p.slot;
    case "address":
      return ["line1", "city", "pincode", "landmark"].every(
        (k) => typeof p[k]==="string" && s.address?.[k] === p[k],
      );
    case "payment-mode":
      return ["PREPAID", "PREPAID_PENDING"].includes(s.payment_mode);
    case "opt-out":
      return s.opted_out === true;
    case "rto":
      return /^RTO/.test(s.status);
    default:
      return false;
  }
}
export async function write(
  t: string,
  awb: string,
  kind: string,
  p: any,
  id: string,
  record: (s: string) => void,
  send = api,
  recover = false,
  canResubmit = () => true,
) {
  const url = "/shipments/" + encodeURIComponent(awb);
  let answer: any;
  for (let i = 0; i < 3; i++) {
    if (!recover || i > 0) {
      if (i > 0 && !canResubmit()) return { state: "Conflict" };
      record("Submitted");
      try {
        answer = await send(t, url + "/" + kind, p, id);
        record("Accepted");
      } catch (e) {
        if (
          e instanceof ApiError &&
          e.code >= 400 &&
          e.code < 500 &&
          ![408, 429, 409].includes(e.code)
        ) {
          record("Rejected " + e.code);
          return { state: "Rejected" };
        }
        record("Uncertain");
      }
    }
    record("Reconciling");
    const current = await send(t, url);
    if (matches(kind, p, current))
      return {
        state: "Verified",
        current,
        link: answer?.payment_link || current.payment_link,
      };
    if (
      current.opted_out ||
      current.status === "DELIVERED" ||
      (kind !== "opt-out" && /^RTO/.test(current.status)) ||
      (kind === "reattempt" && current.next_attempt)
    )
      return { state: "Conflict" };
    await pause(350 * 2 ** i + Math.random() * 250);
  }
  return { state: "Uncertain" };
}
