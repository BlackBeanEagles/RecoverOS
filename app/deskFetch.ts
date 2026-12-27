const key = "recover-judge-v1";
export function guest() {
  return (
    process.env.NEXT_PUBLIC_JUDGE === "1" &&
    typeof window !== "undefined" &&
    new URLSearchParams(location.search).get("ops") !== "1"
  );
}
let serial = Promise.resolve();
let memory = "";
export function clearDemo() {
  memory = "";
  try {
    sessionStorage.removeItem(key);
  } catch {}
  location.reload();
}
export function deskFetch(path: string, opts?: RequestInit): Promise<Response> {
  if (!guest()) return fetch(path, opts);
  const request = serial.then(async () => {
    const url = new URL(path, location.origin);
    let state = memory;
    if (!state)
      try {
        state = sessionStorage.getItem(key) || "";
      } catch {}
    const res = await fetch("/api/judge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      body: JSON.stringify({
        route: url.pathname.slice(5),
        id: url.searchParams.get("id"),
        data: opts?.body ? JSON.parse(String(opts.body)) : undefined,
        state,
      }),
    });
    if (!res.ok) return res;
    const saved = await res.json();
    memory = saved.state;
    try {
      sessionStorage.setItem(key, memory);
    } catch {}
    return Response.json(saved.payload);
  });
  serial = request.then(
    () => {},
    () => {},
  );
  return request;
}
