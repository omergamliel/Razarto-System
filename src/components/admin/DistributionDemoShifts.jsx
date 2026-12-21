import React from "react";
import { CalendarDays } from "lucide-react";

const formatShort = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  return match ? `${match[3]}/${match[2]}` : String(iso || "");
};

const LIMIT = 14;

/**
 * The shifts the fair run actually distributes: every shift inside the run's
 * range, with the person who holds it today. Shown above the picks and the
 * fairness table so the manager sees the input before the outcome.
 */
export default function DistributionDemoShifts({
  shifts = [],
  people = [],
  range = null,
}) {
  const nameById = new Map(
    (people || []).map((person) => [
      Number(person.serial_id),
      person.full_name || `#${person.serial_id}`,
    ]),
  );

  const inRange = (shifts || [])
    .filter(
      (shift) =>
        range &&
        shift?.start_date >= range.startDate &&
        shift?.start_date <= range.endDate,
    )
    .sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));

  const shown = inRange.slice(0, LIMIT);

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-2.5">
      <p className="text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
        <CalendarDays className="w-3.5 h-3.5 text-blue-600" />
        המשמרות לחלוקה
        <span className="text-[10px] font-normal text-gray-400 mr-1">
          {inRange.length} משמרות בטווח, עם מי שמחזיק בהן היום
        </span>
      </p>

      {inRange.length === 0 ? (
        <p className="text-xs text-gray-400 py-2">
          אין משמרות בטווח החלוקה.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {shown.map((shift) => (
            <span
              key={shift.id}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-1.5 py-1 text-[11px] text-gray-700"
            >
              <span className="font-mono text-gray-500">
                {formatShort(shift.start_date)}
              </span>
              <span className="text-gray-300">·</span>
              <span className="truncate max-w-[9rem]">
                {nameById.get(Number(shift.original_user_id)) ||
                  `#${shift.original_user_id}`}
              </span>
            </span>
          ))}
          {inRange.length > shown.length && (
            <span className="inline-flex items-center rounded-lg border border-dashed border-gray-300 px-1.5 py-1 text-[11px] text-gray-500">
              ועוד {inRange.length - shown.length}
            </span>
          )}
        </div>
      )}
    </div>
  );
}