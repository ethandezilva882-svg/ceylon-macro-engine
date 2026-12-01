import { useState } from "react";

function downloadCsv(name, columns, rows) {
  const head = columns.map((c) => c.label).join(",");
  const body = rows.map((r) => columns.map((c) => r[c.key] ?? "").join(","));
  const blob = new Blob([[head, ...body].join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DataTable({ name, columns, rows, limit = 24 }) {
  const [all, setAll] = useState(false);
  if (rows.length === 0) return null;
  const newest = [...rows].reverse();
  const shown = all ? newest : newest.slice(0, limit);
  return (
    <div>
      <div className="table-actions">
        <button className="btn-outline" onClick={() => downloadCsv(name, columns, rows)}>
          Download CSV
        </button>
        {rows.length > limit && (
          <button className="btn-outline" onClick={() => setAll(!all)}>
            {all ? `Show latest ${limit}` : `Show all ${rows.length} rows`}
          </button>
        )}
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>{columns.map((c) => <th key={c.key} scope="col">{c.label}</th>)}</tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.date}>
                {columns.map((c) => (
                  <td key={c.key}>
                    {r[c.key] == null ? "n/a" : c.fmt ? c.fmt(r[c.key]) : r[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
