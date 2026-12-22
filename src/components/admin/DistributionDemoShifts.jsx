import React from "react";
import { CalendarDays } from "lucide-react";
import { typeClass, typeLabel } from "./demoShiftType";

const formatShort = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  return match ? `${match[3]}/${match[2]}` : String(iso || "");
};

/**
 * The shifts that actually need work: the ones whose group has no active
 * member. Everything else in the range keeps its owner, so it is not listed
 * here — this is the input of the fix, nothing else.
 */
export default function DistributionDemoShifts({ picks = [] }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-2.5">
      <p className="text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
        <CalendarDays className="w-3.5 h-3.5 text-blue-600" />
        המשמרות לחלוקה
        <span className="text-[10px] font-normal text-gray-400 mr-1">
          {picks.length} משמרות ללא אחראי פעיל — רק הן מקבלות שיבוץ מחדש, שאר
          המשמרות לא משתנות
        </span>
      </p>

      {picks.length === 0 ? (
        <p className="text-xs text-gray-400 py-2">
          אין משמרות ללא אחראי פעיל — אין מה לשבץ.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {picks.map((pick) => (
            <span
              key={pick.date}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-1.5 py-1 text-[11px] text-gray-700"
            >
              <span className="font-mono text-gray-500">
                {formatShort(pick.date)}
              </span>
              <span
                className={`rounded border px-1 text-[10px] ${typeClass(pick.type)}`}
              >
                {typeLabel(pick.type)}
              </span>
              <span className="text-gray-300">·</span>
              <span className="truncate max-w-[9rem] text-gray-500">
                {pick.fromName || "—"}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}