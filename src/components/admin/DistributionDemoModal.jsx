import React, { useEffect, useMemo, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Check, Loader2, RefreshCw, Scale, Wand2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { todayKey } from "@/lib/utils";
import {
  holidayDefinitions,
  resolveDistributionHolidays,
  yearsOfRange,
} from "@/lib/holidayRanges";
import { demoRangeForShifts, runFairnessDemo } from "@/lib/distributionDemo";
import { findGroupCoverageAlerts } from "@/lib/groupCoverageAlerts";
import DistributionDemoFairnessTable from "./DistributionDemoFairnessTable";
import DistributionDemoPicks from "./DistributionDemoPicks";
import DistributionDemoShifts from "./DistributionDemoShifts";

const formatIL = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "").slice(0, 10));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : String(iso || "");
};

const spreadOf = (rows, key) => {
  if (!rows.length) return 0;
  const totals = rows.map((row) => row[key].total);
  return Math.max(...totals) - Math.min(...totals);
};

/**
 * The maximum-fairness demo behind the group-coverage alert: it runs the same
 * distribution the tab runs (holidays, ordinary days and constraints), shows
 * every user's fairness before and after, and only writes anything when the
 * admin approves it. Opening the window runs it once; "הרצה מחדש" runs it
 * again with a fresh seed.
 */
export default function DistributionDemoModal({
  open,
  alert,
  people = [],
  shifts = [],
  shiftGroups = [],
  members = new Map(),
  holidays = [],
  grace = 0,
  isApplying = false,
  onApply,
  onClose,
  // Walkthrough mode: the run is fed a demo world and nothing may be written.
  readOnly = false,
  fast = false,
}) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const seedRef = useRef(1);

  const range = useMemo(
    () => demoRangeForShifts(shifts, todayKey()),
    [shifts],
  );

  // How many shifts would still have no active owner after the run. Every
  // assignment goes to an active group's member, so this is normally 0 — it is
  // measured, not assumed, so the menu can never claim a fix it didn't make.
  const afterOrphans = useMemo(() => {
    if (!result) return null;
    const alerts = findGroupCoverageAlerts({
      shifts: result.assignments.map((entry) => ({
        id: `pick-${entry.date}`,
        start_date: entry.date,
        original_user_id: entry.personId,
      })),
      people,
      shiftGroups,
      today: todayKey(),
    });
    return alerts.reduce((sum, item) => sum + item.count, 0);
  }, [result, people, shiftGroups]);

  const runDemo = async (seed) => {
    setIsRunning(true);
    setError("");
    try {
      const constraints = await base44.entities.ConsiderationRequest.list();
      const { holidays: resolvedHolidays, cholHamoedDates } =
        await resolveDistributionHolidays(
          holidayDefinitions(holidays),
          yearsOfRange(range.startDate, range.endDate),
        );
      const demo = runFairnessDemo({
        startDate: range.startDate,
        endDate: range.endDate,
        people,
        shiftGroups,
        members,
        shifts,
        constraints,
        holidays: resolvedHolidays,
        cholHamoedDates,
        grace: Math.max(0, Math.floor(Number(grace)) || 0),
        seed,
        // The walkthrough runs a lighter search so the menu answers at once.
        runs: fast ? 1 : undefined,
        iterations: fast ? 60000 : undefined,
      });
      setResult(demo);
    } catch (e) {
      setResult(null);
      setError(e?.message || "הרצת הדמו נכשלה. נסו שוב.");
    } finally {
      setIsRunning(false);
    }
  };

  // Opening the window runs the demo straight away.
  useEffect(() => {
    if (!open) {
      setResult(null);
      setError("");
      return;
    }
    seedRef.current = Math.floor(Math.random() * 100000) + 1;
    runDemo(seedRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const rerun = () => {
    seedRef.current = Math.floor(Math.random() * 100000) + 1;
    runDemo(seedRef.current);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        dir="rtl"
        closePosition="left-4 top-4"
        className="w-[96vw] sm:max-w-[980px] max-h-[92vh] p-0 gap-0 flex flex-col overflow-hidden text-right"
      >
        <DialogHeader
          data-tour="alert-fix-menu"
          className="px-4 py-3 border-b border-gray-100 shrink-0 text-right space-y-1"
        >
          <DialogTitle className="flex items-center gap-2 text-base md:text-lg text-gray-800">
            <Wand2 className="w-5 h-5 text-red-600" />
            דמו — חלוקה הוגנת מקסימלית
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500">
            {alert
              ? `קבוצה ${alert.symbol} · ${alert.count} משמרות עתידיות ללא משתמש פעיל · `
              : ""}
            {formatIL(result?.startDate || range.startDate)} —{" "}
            {formatIL(result?.endDate || range.endDate)} · טרם נשמר דבר
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 md:p-4 space-y-3 bg-[#F9FAFB]">
          {isRunning && !result && (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-gray-500">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
              מריץ חלוקה הוגנת (חגים, משמרות ואילוצים)...
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {result && (
            <>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-600">
                <span className="rounded-full bg-white border border-gray-200 px-2 py-1">
                  {result.assignments.length} משמרות בחלוקה
                </span>
                <span className="rounded-full bg-white border border-gray-200 px-2 py-1">
                  {result.poolSize} עובדים פעילים
                </span>
                <span className="rounded-full bg-white border border-gray-200 px-2 py-1">
                  {result.constraintDays} אילוצים
                </span>
                <span className="rounded-full bg-white border border-gray-200 px-2 py-1">
                  {result.holidayDays} ימי חג
                </span>
                {alert && (
                  <span className="rounded-full bg-white border border-red-200 text-red-700 px-2 py-1">
                    משמרות ללא אחראי פעיל: <b>{alert.count}</b> לפני ←{" "}
                    <b
                      className={
                        afterOrphans ? "text-red-700" : "text-emerald-700"
                      }
                    >
                      {afterOrphans ?? "—"}
                    </b>{" "}
                    אחרי
                  </span>
                )}
                <span
                  className="rounded-full bg-white border border-gray-200 px-2 py-1"
                  title="ההפרש בין מספר המשמרות של מי שמחזיק הכי הרבה למי שמחזיק הכי מעט — לא מספר קבוצות או בעיות"
                >
                  פער המשמרות בין אנשים: {spreadOf(result.rows, "before")} לפני
                  ←{" "}
                  <b className="text-emerald-700">
                    {spreadOf(result.rows, "after")}
                  </b>{" "}
                  אחרי
                </span>
              </div>

              {result.skipped.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                  {result.skipped.length} ימים בטווח יישארו בלי משמרת — תחת
                  המגבלה של משמרת אחת לאדם בשבוע אין מי שיכסה אותם. משמרות של
                  קבוצה ללא משתמש פעיל תמיד מקבלות אחראי פעיל בחלוקה.
                </div>
              )}

              <div data-tour="alert-fix-shifts">
                <DistributionDemoShifts
                  shifts={shifts}
                  people={people}
                  range={result}
                />
              </div>

              <div data-tour="alert-fix-picks">
                <DistributionDemoPicks
                  assignments={result.assignments}
                  people={people}
                />
              </div>

              <div
                data-tour="alert-fix-fairness"
                className="bg-white rounded-xl border border-gray-100 shadow-sm p-2.5"
              >
                <p className="text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-blue-600" />
                  הוגנות לכל משתמש — לפני ואחרי
                  <span className="text-[10px] font-normal text-gray-400 mr-1">
                    לכל סוג יום (חג / סופ״ש / חמישי / רגיל): לפני ← אחרי
                  </span>
                </p>
                <DistributionDemoFairnessTable rows={result.rows} />
                <p className="text-[10px] text-gray-500 mt-1.5 leading-relaxed">
                  המדיניות: איזון נפרד לכל סוג יום (חג, סופ״ש, חמישי, רגיל) לפי
                  מספר המשמרות באותו סוג, ושמירה על מרווח מהמשמרות הקרובות של מי
                  שמקבל — כדי שהמשמרות יישארו מפוזרות באופן שווה.
                </p>
              </div>

              <p className="text-[11px] text-gray-500">
                אישור מחליף את {result.replaceShiftIds.length} המשמרות הקיימות
                בטווח בשיבוץ החדש, ומשבץ מחדש גם את משמרות הקבוצה ללא משתמש פעיל.
              </p>
            </>
          )}
        </div>

        <div className="shrink-0 border-t border-gray-100 bg-white px-3 md:px-4 py-3 flex flex-col-reverse sm:flex-row items-center justify-between gap-2">
          <span className="text-[11px] text-gray-500">
            {readOnly
              ? "בסיור המודרך לא נשמר דבר — אפשר להריץ מחדש ולראות חלוקה אחרת."
              : "הדמו אינו כותב דבר — רק אישור משבץ משמרות."}
          </span>
          <div
            data-tour="alert-fix-actions"
            className="flex items-center gap-2 w-full sm:w-auto"
          >
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isApplying}
              className="flex-1 sm:flex-none rounded-xl"
            >
              ביטול
            </Button>
            <Button
              variant="outline"
              onClick={rerun}
              data-tour="alert-fix-rerun"
              disabled={isRunning || isApplying}
              className="flex-1 sm:flex-none rounded-xl gap-2 border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
            >
              <RefreshCw className={`w-4 h-4 ${isRunning ? "animate-spin" : ""}`} />
              {isRunning ? "מריץ..." : "הרצה מחדש"}
            </Button>
            <Button
              onClick={() => result && onApply(result)}
              disabled={!result || isRunning || isApplying || readOnly}
              className="flex-1 sm:flex-none rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
            >
              {isApplying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {isApplying ? "משבץ..." : "אישור והחלה"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}