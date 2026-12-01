import { useState } from "react";
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { api, num } from "../api";
import { useAsync } from "../useAsync";
import { labelFor } from "../eventTypes";
import TimeChart from "../components/TimeChart";
import { Loading, ErrorBanner } from "../components/Status";

const FROM = "2020-01-01";
const TO = "2024-12-31";
const toT = (d) => Date.parse(d);

function Selector({ label, options, value, onChange, suffix }) {
  return (
    <div className="range-buttons" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} aria-pressed={value === o} onClick={() => onChange(o)}>
          {o}{suffix}
        </button>
      ))}
    </div>
  );
}

function PointTip({ active, payload, xLabel, yLabel }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload;
  return (
    <div className="card" style={{ padding: "8px 12px", fontSize: 13 }}>
      <div>{p.month}</div>
      <div>{xLabel}: {p.x.toFixed(2)}</div>
      <div>{yLabel}: {p.y.toFixed(2)}</div>
    </div>
  );
}

function ScatterCard({ title, points, xKey, xLabel, yKey, yLabel, color }) {
  const data = points.map((p) => ({ month: p.month, x: Number(p[xKey]), y: Number(p[yKey]) }));
  return (
    <section className="card chart-card">
      <h3>{title}</h3>
      {data.length === 0 ? (
        <p className="muted">No data available for this selection.</p>
      ) : (
        <ResponsiveContainer width="100%" height={340}>
          <ScatterChart margin={{ top: 8, right: 16, bottom: 28, left: 8 }}>
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
            <XAxis
              type="number" dataKey="x" name={xLabel} domain={["auto", "auto"]} tick={{ fontSize: 12 }}
              label={{ value: xLabel, position: "insideBottom", offset: -16, fontSize: 12 }}
            />
            <YAxis
              type="number" dataKey="y" name={yLabel} domain={["auto", "auto"]} tick={{ fontSize: 12 }} width={56}
              label={{ value: yLabel, angle: -90, position: "insideLeft", fontSize: 12 }}
            />
            <Tooltip cursor={{ strokeDasharray: "3 3" }} content={<PointTip xLabel={xLabel} yLabel={yLabel} />} />
            <Scatter data={data} fill={color} isAnimationActive={false} />
          </ScatterChart>
        </ResponsiveContainer>
      )}
      <div className="chart-foot">{data.length} data points</div>
    </section>
  );
}

function Summary({ data, subject }) {
  const { correlation: r, sample_size: n } = data;
  if (r == null) {
    return <p className="callout">Not enough overlapping data to compute a correlation here ({n} points found).</p>;
  }
  const a = Math.abs(r);
  const strength = a >= 0.7 ? "strong" : a >= 0.4 ? "moderate" : a >= 0.2 ? "weak" : "negligible";
  const dir = r < 0 ? "negative" : "positive";
  return (
    <p className="callout">
      Correlation of <strong>{r.toFixed(2)}</strong> across {n} monthly observations: a {strength} {dir} relationship
      between {subject}. This is correlation, not causation.{" "}
      {n < 30
        ? `With only ${n} points, a single odd month can swing this number a lot, so treat it as a rough pattern, not a finding.`
        : "Even with a decent sample, other things moving at the same time can produce this on their own."}
    </p>
  );
}

function RateSection() {
  const [lag, setLag] = useState(6);
  const q = useAsync(() => api.rateVsInflation(lag), [lag]);
  return (
    <section>
      <div className="section-head">
        <h2>Policy rate vs inflation</h2>
        <Selector label="Lag in months" options={[3, 6, 9, 12]} value={lag} onChange={setLag} suffix=" mo" />
      </div>
      {q.error ? <ErrorBanner /> : q.loading || !q.data ? <Loading /> : (
        <>
          <ScatterCard
            title={`Policy rate vs inflation ${lag} months later`}
            points={q.data.points}
            xKey="rate" xLabel="Policy rate (%)"
            yKey="inflation" yLabel="Inflation (%)"
            color="#667EEA"
          />
          <Summary data={q.data} subject={`the policy rate and inflation ${lag} months later`} />
        </>
      )}
    </section>
  );
}

function FxSection() {
  const [win, setWin] = useState(90);
  const q = useAsync(() => api.lkrVsInflation(win), [win]);
  return (
    <section>
      <div className="section-head">
        <h2>LKR depreciation vs inflation</h2>
        <Selector label="Window in days" options={[30, 60, 90]} value={win} onChange={setWin} suffix=" d" />
      </div>
      {q.error ? <ErrorBanner /> : q.loading || !q.data ? <Loading /> : (
        <>
          <ScatterCard
            title={`USD/LKR change over ${win} days vs inflation`}
            points={q.data.points}
            xKey="fx_change_pct" xLabel="USD/LKR change (%)"
            yKey="inflation" yLabel="Inflation (%)"
            color="#D69E2E"
          />
          <Summary data={q.data} subject={`rupee depreciation over ${win} days and inflation`} />
        </>
      )}
    </section>
  );
}

function CrisisSection() {
  const rates = useAsync(api.rates, []);
  const fx = useAsync(() => api.exchange("USD"), []);
  const events = useAsync(api.events, []);
  const inflation = useAsync(api.inflation, []);

  if (rates.error || fx.error || events.error || inflation.error) return <ErrorBanner />;
  if (rates.loading || fx.loading || events.loading || inflation.loading) return <Loading />;

  const inWin = (r) => r.date >= FROM && r.date <= TO;
  const before = rates.data.filter((r) => r.date < FROM).at(-1);
  const rateRows = [
    ...(before ? [{ t: toT(FROM), sdfr: num(before.sdfr), slfr: num(before.slfr), opr: num(before.opr) }] : []),
    ...rates.data.filter(inWin).map((r) => ({ t: toT(r.date), sdfr: num(r.sdfr), slfr: num(r.slfr), opr: num(r.opr) })),
  ];
  const fxRows = fx.data.filter(inWin).map((r) => ({ t: toT(r.date), rate: num(r.rate) }));
  const evs = events.data.filter(inWin);
  const mark = (types, rows) => {
    if (rows.length === 0) return [];
    const lo = rows[0].t;
    const hi = rows[rows.length - 1].t;
    return evs
      .filter((e) => types.includes(e.event_type))
      .map((e) => ({ t: toT(e.date), title: e.title }))
      .filter((e) => e.t >= lo && e.t <= hi);
  };
  const inflFirst = inflation.data[0]?.date;

  return (
    <section>
      <h2>Crisis period, 2020 to 2024</h2>
      <TimeChart
        title="Policy rate, 2020 to 2024"
        yLabel="Rate (%)"
        unit="%"
        step
        data={rateRows}
        events={mark(["RATE_HIKE", "RATE_CUT"], rateRows)}
        lines={[
          { key: "sdfr", name: "SDFR", color: "#667EEA" },
          { key: "slfr", name: "SLFR", color: "#9F7AEA" },
          { key: "opr", name: "OPR", color: "#38A169" },
        ]}
      />
      <TimeChart
        title="USD/LKR (monthly average), 2020 to 2024"
        yLabel="LKR per USD"
        data={fxRows}
        events={mark(["LKR_DEPRECIATION"], fxRows)}
        lines={[{ key: "rate", name: "USD/LKR", color: "#D69E2E" }]}
      />
      {inflFirst && inflFirst > TO && (
        <p className="callout">
          Inflation is not charted here because the CPI data in this database only starts at {inflFirst}. Showing the
          2022 inflation surge honestly needs the older CBSL CPI history, which is not loaded yet.
        </p>
      )}
      <h3>Detected events in this period</h3>
      {evs.length === 0 ? (
        <p className="muted">No detected events in this period.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {evs.map((e) => (
            <li key={e.id} className="event-meta" style={{ padding: "6px 0" }}>
              <span>{e.date}</span>
              <span className={`badge badge-${e.event_type}`}>{labelFor(e.event_type)}</span>
              <span>{e.title}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Correlation() {
  return (
    <div className="container page">
      <h1>Correlation</h1>
      <p className="callout">
        These are simple statistical relationships on a small amount of data. They are not forecasts and they do not
        show that one thing caused another.
      </p>
      <RateSection />
      <FxSection />
      <CrisisSection />
    </div>
  );
}
