import React from "react";

const KINDS = [
  { key: "holidays", label: "ימי חג" },
  { key: "weekends", label: "סופ״ש" },
  { key: "thursdays", label: "חמישי" },
  { key: "regular", label: "רגיל" },
];

const round1 = (value) => Math.round(value * 10) / 10;

function Delta({ value }) {
  if (!value) return <span className="font-mono text-gray-400">0</span>;
  return (
    <span
      className={`font-mono font-semibold ${
        value > 0 ? "text-emerald-700" : "text-blue-700"
      }`}
    >
      {value > 0 ? `+${value}` : value}
    </span>
  );
}

/**
 * Before/after fairness of the demo run, in the same shape as the advanced
 * preview's fairness table: what each person holds today and what the fair run
 * would give them.
 */
export default function DistributionDemoFairnessTable({ rows = [] }) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-gray-400 text-center py-6">
        לא נמצאו משתמשים להשוואה.
      </p>
    );
  }
  const totalAfter = rows.reduce((sum, row) => sum + row.after.total, 0);
  const equalShare = round1(totalAfter / rows.length);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="text-[11px] text-gray-500">
            <th className="text-right font-medium px-2 py-1.5">משתמש</th>
            <th className="font-medium px-2 py-1.5">לפני</th>
            <th className="font-medium px-2 py-1.5">אחרי</th>
            <th className="font-medium px-2 py-1.5">שינוי</th>
            {KINDS.map((kind) => (
              <th key={kind.key} className="font-medium px-2 py-1.5">
                {kind.label}
              </th>
            ))}
            <th className="font-medium px-2 py-1.5">עומס</th>
          </tr>
          <tr className="text-[10px] text-gray-400 border-b border-gray-100">
            <td className="px-2 py-1 text-right">חלק שווה</td>
            <td className="px-2 py-1 text-center font-mono">—</td>
            <td className="px-2 py-1 text-center font-mono">{equalShare}</td>
            <td className="px-2 py-1 text-center font-mono">—</td>
            {KINDS.map((kind) => (
              <td key={kind.key} className="px-2 py-1 text-center font-mono">
                —
              </td>
            ))}
            <td className="px-2 py-1 text-center font-mono">—</td>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.personId} className="border-b border-gray-50">
              <td className="px-2 py-1.5 text-right">
                <span className="font-medium text-gray-800">{row.name}</span>
                {row.group && (
                  <span className="text-[10px] text-gray-400 mr-1.5">
                    קבוצה {row.group}
                  </span>
                )}
              </td>
              <td className="px-2 py-1.5 text-center font-mono text-gray-500">
                {row.before.total}
              </td>
              <td className="px-2 py-1.5 text-center font-mono font-semibold text-gray-800">
                {row.after.total}
              </td>
              <td className="px-2 py-1.5 text-center">
                <Delta value={row.delta} />
              </td>
              {KINDS.map((kind) => (
                <td key={kind.key} className="px-2 py-1.5 text-center font-mono">
                  <span className="text-gray-400">{row.before[kind.key]}</span>
                  <span className="text-gray-300 mx-0.5">→</span>
                  <span className="font-semibold text-gray-800">
                    {row.after[kind.key]}
                  </span>
                </td>
              ))}
              <td className="px-2 py-1.5 text-center font-mono text-gray-600">
                {round1(row.before.load)} → {round1(row.after.load)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}