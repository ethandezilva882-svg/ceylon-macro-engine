import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAsync } from "../useAsync";
import { labelFor, TYPE_LABEL } from "../eventTypes";
import { Loading, ErrorBanner } from "../components/Status";

const PAGE = 20;
const SHOW_FOR = {
  RATE_HIKE: "rates",
  RATE_CUT: "rates",
  INFLATION_SPIKE: "inflation",
  INFLATION_NORMALISATION: "inflation",
  LKR_DEPRECIATION: "fx",
};

function shift(dateStr, months) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

function chartLink(e) {
  const p = new URLSearchParams({
    from: shift(e.date, -6),
    to: shift(e.date, 6),
    show: SHOW_FOR[e.event_type] ?? "rates",
  });
  return `/macro?${p.toString()}`;
}

export default function Events() {
  const q = useAsync(api.events, []);
  const [selected, setSelected] = useState(null);
  const [count, setCount] = useState(PAGE);

  const types = useMemo(
    () => [...new Set((q.data ?? []).map((e) => e.event_type))].sort(),
    [q.data]
  );
  const active = selected ?? types;

  const filtered = useMemo(
    () => (q.data ?? []).filter((e) => active.includes(e.event_type)).reverse(),
    [q.data, active]
  );

  if (q.error) return <div className="container page"><ErrorBanner /></div>;
  if (q.loading) return <div className="container page"><Loading /></div>;

  const toggle = (t) => {
    const next = active.includes(t) ? active.filter((x) => x !== t) : [...active, t];
    setSelected(next);
    setCount(PAGE);
  };

  return (
    <div className="container page">
      <h1>Macro Events</h1>
      <p className="muted">
        Detected automatically from the data: policy rate moves of 50 bps or more, USD/LKR rising 5% or more within
        30 days, and monthly CCPI jumps of 5% or more.
      </p>

      <div className="controls-bar">
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>Event types</legend>
          <div className="check-row">
            {types.map((t) => (
              <label key={t}>
                <input type="checkbox" checked={active.includes(t)} onChange={() => toggle(t)} />{" "}
                {TYPE_LABEL[t] ?? t}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {filtered.length === 0 ? (
        <p className="muted">No events match the selected types.</p>
      ) : (
        <>
          <p className="muted">{filtered.length} events, newest first.</p>
          {filtered.slice(0, count).map((e) => (
            <article key={e.id} className="event-item">
              <div className="event-meta">
                <span className={`badge badge-${e.event_type}`}>{labelFor(e.event_type)}</span>
                <span>{e.date}</span>
              </div>
              <h3>{e.title}</h3>
              {e.description && <p>{e.description}</p>}
              <Link className="btn-outline" to={chartLink(e)}>View on chart</Link>
            </article>
          ))}
          {count < filtered.length && (
            <button className="btn-outline" onClick={() => setCount(count + PAGE)}>
              Show more
            </button>
          )}
        </>
      )}
    </div>
  );
}
