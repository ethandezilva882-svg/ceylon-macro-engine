import { api } from "../api";
import { useAsync } from "../useAsync";

const day = (v) => new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const month = (v) => (v ? new Date(v).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "none");

export default function DataFreshness() {
  const { data, error } = useAsync(api.freshness, []);
  if (error || !data) return null;
  return (
    <div className="container">
      {data.stale && (
        <p className="callout" role="status">
          {data.files_downloaded_at
            ? `Data may be out of date. The source files were downloaded ${data.age_days} days ago.`
            : "Data may be out of date. No refresh has been recorded yet."}
        </p>
      )}
      <p className="freshness">
        {data.files_downloaded_at && `Data last updated ${day(data.files_downloaded_at)}. `}
        Latest inflation: {month(data.latest_inflation_month)}. Latest exchange rates: {month(data.latest_exchange_month)}.
      </p>
    </div>
  );
}
