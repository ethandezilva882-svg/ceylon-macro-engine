import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, num } from "../api";
import { useAsync } from "../useAsync";
import TimeChart from "../components/TimeChart";
import DataTable from "../components/DataTable";
import { Loading, ErrorBanner } from "../components/Status";

const CURRENCIES = ["USD", "GBP", "EUR", "INR", "JPY", "CHF", "AUD", "CAD", "SGD", "DKK", "HKD", "NZD", "NOK", "SEK"];
const PRESETS = [
  { label: "1Y", years: 1 },
  { label: "5Y", years: 5 },
  { label: "10Y", years: 10 },
  { label: "All", years: null },
];
const ALL_SHOW = ["rates", "inflation", "fx"];
const SHOW_LABEL = { rates: "Policy rates", inflation: "Inflation", fx: "Exchange rate" };
const toT = (d) => Date.parse(d);
const f2 = (v) => Number(v).toFixed(2);
const r4 = (v) => Math.round(v * 10000) / 10000;

const within = (rows, from, to) =>
  rows.filter((r) => (!from || r.date >= from) && (!to || r.date <= to));

function presetFrom(years) {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d.toISOString().slice(0, 10);
}

function withChange(rows, key) {
  return rows.map((r, i) => {
    const prev = i > 0 ? rows[i - 1][key] : null;
    return { ...r, change: prev == null || r[key] == null ? null : r4(r[key] - prev) };
  });
}

function eventsFor(events, types, rows) {
  if (rows.length === 0) return [];
  const lo = rows[0].t;
  const hi = rows[rows.length - 1].t;
  return events
    .filter((e) => types.includes(e.event_type))
    .map((e) => ({ t: toT(e.date), title: e.title }))
    .filter((e) => e.t >= lo && e.t <= hi);
}

export default function Macro() {
  const [params] = useSearchParams();
  const [from, setFrom] = useState(params.get("from") ?? "");
  const [to, setTo] = useState(params.get("to") ?? "");
  const [show, setShow] = useState(() => {
    const p = (params.get("show") ?? "").split(",").filter((x) => ALL_SHOW.includes(x));
    return p.length ? p : ALL_SHOW;
  });
  const [inflType, setInflType] = useState("CCPI");
  const [currency, setCurrency] = useState("USD");

  const rates = useAsync(api.rates, []);
  const inflation = useAsync(api.inflation, []);
  const fx = useAsync(() => api.exchange(currency), [currency]);
  const events = useAsync(api.events, []);

  const inflKey = inflType.toLowerCase();

  const rateRows = useMemo(
    () =>
      within(
        (rates.data ?? []).map((r) => ({
          date: r.date, t: toT(r.date),
          sdfr: num(r.sdfr), slfr: num(r.slfr), opr: num(r.opr), change_bps: r.change_bps,
        })),
        from, to
      ),
    [rates.data, from, to]
  );

  const inflAll = useMemo(
    () =>
      (inflation.data ?? [])
        .map((r) => ({ date: r.date, t: toT(r.date), index: num(r[inflKey]), yoy: num(r[inflKey + "_yoy"]) }))
        .filter((r) => r.index != null || r.yoy != null),
    [inflation.data, inflKey]
  );
  const inflRows = useMemo(() => withChange(within(inflAll, from, to), "yoy"), [inflAll, from, to]);

  const fxRows = useMemo(
    () =>
      withChange(
        within((fx.data ?? []).map((r) => ({ date: r.date, t: toT(r.date), rate: num(r.rate) })), from, to),
        "rate"
      ),
    [fx.data, from, to]
  );

  if (rates.error || inflation.error || fx.error) {
    return <div className="container page"><ErrorBanner /></div>;
  }
  if (rates.loading || inflation.loading) {
    return <div className="container page"><Loading /></div>;
  }

  const evs = events.data ?? [];
  const toggle = (k) => setShow((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  const active = (y) => (y == null ? !from && !to : !to && from === presetFrom(y));

  return (
    <div className="container page">
      <h1>Macro Explorer</h1>
      <p className="muted">Pick a date range and the indicators you want. Tables below each chart have the raw values.</p>

      <div className="controls-bar">
        <label className="field">From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <div className="range-buttons" role="group" aria-label="Quick range">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              aria-pressed={active(p.years)}
              onClick={() => { setFrom(p.years ? presetFrom(p.years) : ""); setTo(""); }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>Indicators</legend>
          <div className="check-row">
            {ALL_SHOW.map((k) => (
              <label key={k}>
                <input type="checkbox" checked={show.includes(k)} onChange={() => toggle(k)} /> {SHOW_LABEL[k]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">Inflation index
          <select value={inflType} onChange={(e) => setInflType(e.target.value)}>
            <option value="CCPI">CCPI (Colombo)</option>
            <option value="NCPI">NCPI (National)</option>
          </select>
        </label>
        <label className="field">Currency
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      </div>

      {show.length === 0 && <p className="muted">Pick at least one indicator.</p>}

      {show.includes("rates") && (
        <section>
          <h2>Policy rates</h2>
          <TimeChart
            title="Policy Rate History"
            yLabel="Rate (%)"
            unit="%"
            step
            data={rateRows}
            events={eventsFor(evs, ["RATE_HIKE", "RATE_CUT"], rateRows)}
            lines={[
              { key: "sdfr", name: "SDFR", color: "#667EEA" },
              { key: "slfr", name: "SLFR", color: "#9F7AEA" },
              { key: "opr", name: "OPR (from Nov 2024)", color: "#38A169" },
            ]}
          />
          <p className="callout">
            CBSL switched to the Overnight Policy Rate (OPR) as its policy rate on 27 Nov 2024. SDFR and SLFR still
            exist, but as margins around the OPR, so the OPR series only starts then.
          </p>
          <DataTable
            name="policy_rates.csv"
            rows={rateRows}
            columns={[
              { key: "date", label: "Date" },
              { key: "opr", label: "OPR (%)", fmt: f2 },
              { key: "sdfr", label: "SDFR (%)", fmt: f2 },
              { key: "slfr", label: "SLFR (%)", fmt: f2 },
              { key: "change_bps", label: "Change (bps)" },
            ]}
          />
        </section>
      )}

      {show.includes("inflation") && (
        <section>
          <h2>Inflation</h2>
          <TimeChart
            title={`${inflType} Inflation (year on year)`}
            yLabel="Inflation (%)"
            unit="%"
            data={inflRows}
            events={eventsFor(evs, ["INFLATION_SPIKE"], inflRows)}
            lines={[{ key: "yoy", name: `${inflType} YoY`, color: inflType === "CCPI" ? "#E53E3E" : "#A0AEC0" }]}
          />
          {inflAll.length > 0 && (
            <p className="callout">
              Inflation data in this database starts {inflAll[0].date}. Anything before that will show as empty.
            </p>
          )}
          <DataTable
            name={`${inflKey}.csv`}
            rows={inflRows}
            columns={[
              { key: "date", label: "Date" },
              { key: "index", label: "Index", fmt: (v) => Number(v).toFixed(1) },
              { key: "yoy", label: "YoY (%)", fmt: (v) => Number(v).toFixed(1) },
              { key: "change", label: "YoY change (pts)", fmt: (v) => Number(v).toFixed(1) },
            ]}
          />
        </section>
      )}

      {show.includes("fx") && (
        <section>
          <h2>Exchange rate</h2>
          {fx.loading ? (
            <Loading />
          ) : (
            <>
              <TimeChart
                title={`${currency} / LKR (monthly average)`}
                yLabel={`LKR per ${currency}`}
                data={fxRows}
                events={currency === "USD" ? eventsFor(evs, ["LKR_DEPRECIATION"], fxRows) : []}
                lines={[{ key: "rate", name: `${currency}/LKR`, color: "#D69E2E" }]}
              />
              <p className="callout">
                These are CBSL monthly averages, dated the 1st of each month. They smooth out short spikes. Depreciation
                events are only marked on the USD chart.
              </p>
              <DataTable
                name={`${currency.toLowerCase()}_lkr.csv`}
                rows={fxRows}
                columns={[
                  { key: "date", label: "Month" },
                  { key: "rate", label: `LKR per ${currency}`, fmt: (v) => Number(v).toFixed(4) },
                  { key: "change", label: "Change", fmt: (v) => Number(v).toFixed(4) },
                ]}
              />
            </>
          )}
        </section>
      )}
    </div>
  );
}
