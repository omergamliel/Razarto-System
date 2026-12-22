import React from "react";
import { ArrowLeft, UserCheck } from "lucide-react";
import { gapLabel, typeClass, typeLabel } from "./demoShiftType";

const formatShort = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  return match ? `${match[3]}/${match[2]}` : String(iso || "");
};

const gapText = (gap) =>
  !gap
    ? "אין משמרות אחרות"
    : `${gapLabel(gap.gap)} מהמשמרת ב־${formatShort(gap.date)} (${typeLabel(
        gap.type,
      )})`;

/**
 * Who gets what: one row per shift the algorithm re-staffed — the day and its
 * type, the previous holder, the new one, and how far the day sits from the
 * nearest other shift of each of them (before = the previous holder's
 * calendar, after = the new holder's), with that neighbour's own type.
 */
export default function DistributionDemoPicks({ picks = [] }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-2.5">
      <p className="text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
        <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
        מי מקבל מה
        <span className="text-[10px] font-normal text-gray-400 mr-1">
          לכל משמרת: מי קיבל אותה, סוג המשמרת והמרווח מהמשמרות הקרובות של מי
          שמחזיק בה — לפני ואחרי
        </span>
      </p>

      {picks.length === 0 ? (
        <p className="text-xs text-gray-400 py-2">אין שיבוצים להצגה.</p>
      ) : (
        <ul className="space-y-1">
          {picks.map((pick) => (
            <li
              key={pick.date}
              className="rounded-lg border border-gray-100 px-2 py-1"
            >
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-mono font-semibold text-gray-800">
                  {formatShort(pick.date)}
                </span>
                <span
                  className={`rounded border px-1 text-[10px] ${typeClass(
                    pick.type,
                  )}`}
                >
                  {typeLabel(pick.type)}
                </span>
                <span className="text-gray-300">·</span>
                <span className="truncate max-w-[8rem] text-gray-500">
                  {pick.fromName || "—"}
                </span>
                <ArrowLeft className="w-3 h-3 shrink-0 text-gray-400" />
                <span className="font-medium text-emerald-700">
                  {pick.toName}
                </span>
              </div>
              <div className="mt-0.5 grid gap-x-3 gap-y-0.5 text-[10.5px] text-gray-500 sm:grid-cols-2">
                <span>
                  לפני (מול המשמרות של {pick.fromName || "—"}):{" "}
                  <b className="font-medium text-gray-700">
                    {gapText(pick.before)}
                  </b>
                </span>
                <span>
                  אחרי (מול המשמרות של {pick.toName}):{" "}
                  <b className="font-medium text-gray-700">
                    {gapText(pick.after)}
                  </b>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}