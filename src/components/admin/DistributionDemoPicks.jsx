import React from "react";
import { UserCheck } from "lucide-react";

const formatShort = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  return match ? `${match[3]}/${match[2]}` : String(iso || "");
};

const DATES_LIMIT = 10;

/**
 * Who gets what: the algorithm's picks for the range, grouped per person, so the
 * manager can see the actual assignment the fair run chose before approving it.
 */
export default function DistributionDemoPicks({
  assignments = [],
  people = [],
}) {
  const nameById = new Map(
    (people || []).map((person) => [
      Number(person.serial_id),
      person.full_name || `#${person.serial_id}`,
    ]),
  );

  const byPerson = new Map();
  (assignments || []).forEach((entry) => {
    const id = Number(entry.personId);
    if (!byPerson.has(id)) byPerson.set(id, []);
    byPerson.get(id).push(String(entry.date));
  });
  const rows = [...byPerson.entries()]
    .map(([id, dates]) => ({
      id,
      name: nameById.get(id) || `#${id}`,
      dates: dates.sort(),
    }))
    .sort((a, b) => b.dates.length - a.dates.length || a.name.localeCompare(b.name, "he"));

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-2.5">
      <p className="text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
        <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
        מי מקבל מה
        <span className="text-[10px] font-normal text-gray-400 mr-1">
          הבחירה של האלגוריתם לכל משמרת בטווח
        </span>
      </p>

      {rows.length === 0 ? (
        <p className="text-xs text-gray-400 py-2">אין שיבוצים להצגה.</p>
      ) : (
        <ul className="space-y-1">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex items-start gap-2 rounded-lg border border-gray-100 px-2 py-1"
            >
              <span className="shrink-0 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold px-1.5 py-0.5 tabular-nums">
                {row.dates.length}
              </span>
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-gray-800">
                  {row.name}
                </span>
                <span className="block text-[11px] text-gray-500 font-mono leading-relaxed">
                  {row.dates.slice(0, DATES_LIMIT).map(formatShort).join(", ")}
                  {row.dates.length > DATES_LIMIT ? " …" : ""}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}