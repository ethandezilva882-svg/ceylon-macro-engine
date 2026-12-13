const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api";

async function get(path, params) {
  const url = new URL(BASE + path);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v != null) url.searchParams.set(k, v);
    });
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

async function post(path, body) {
  const res = await fetch(BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => {
    throw new Error("Could not reach the server. Please try again.");
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // FastAPI sends a string for its own errors and a list for validation errors.
    const detail = Array.isArray(data?.detail) ? data.detail[0]?.msg : data?.detail;
    throw new Error(detail || "Something went wrong. Please try again.");
  }
  return data;
}

const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

export const api = {
  register: (email, password) => post("/auth/register", { email, password }),
  login: (email, password) => post("/auth/login", { email, password }),
  rates: () => get("/rates").then((r) => [...r].sort(byDate)),
  inflation: () => get("/inflation").then((r) => [...r].sort(byDate)),
  exchange: (currency = "USD") =>
    get("/exchange", { currency }).then((r) =>
      r.filter((x) => x.currency === currency).sort(byDate)
    ),
  events: () => get("/events").then((r) => [...r].sort(byDate)),
  summary: () => get("/summary"),
  freshness: () => get("/freshness"),
  rateVsInflation: (lag_months = 6) => get("/correlation/rate-vs-inflation", { lag_months }),
  lkrVsInflation: (window_days = 90) => get("/correlation/lkr-vs-inflation", { window_days }),
};

// The API returns decimals as strings ("9.00"), so convert before any maths.
export const num = (v) => (v == null ? null : Number(v));
