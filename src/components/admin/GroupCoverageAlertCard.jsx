import React from "react";
import { AlertTriangle, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

const formatIL = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "").slice(0, 10));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : String(iso || "");
};

/**
 * The red alert shown at the top of the distribution tab: groups that still
 * have future shifts but no active member, with a button that opens the
 * maximum-fairness demo run.
 */
export default function GroupCoverageAlertCard({ alerts = [], onOpenDemo }) {
  if (!alerts.length) return null;
  const total = alerts.reduce((sum, alert) => sum + alert.count, 0);

  return (
    <div
      data-tour="group-alert-card"
      className="rounded-2xl border-2 border-red-300 bg-red-50 p-4 shadow-sm"
      dir="rtl"
    >
      <div className="flex items-start gap-2">
        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5 text-red-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-red-800">
            קבוצות עם משמרות עתידיות וללא משתמש פעיל
          </p>
          <p className="text-xs text-red-700 mt-1">
            {alerts.length === 1
              ? "לקבוצה אחת יש משמרות עתידיות אך אין בה משתמש פעיל (למשל כי המשתמש הושבת) —"
              : `ל-${alerts.length} קבוצות יש משמרות עתידיות אך אין בהן משתמש פעיל —`}{" "}
            {total} משמרות אינן משויכות לאף אחד מהפעילים.
          </p>

          <div className="mt-2 space-y-1.5">
            {alerts.map((alert) => (
              <div
                key={alert.symbol}
                className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-white/70 border border-red-200 px-2.5 py-1.5 text-[11px] text-red-800"
              >
                <span className="font-semibold">קבוצה {alert.symbol}</span>
                <span className="text-red-600">·</span>
                <span>{alert.count} משמרות</span>
                <span className="text-red-600">·</span>
                <span dir="ltr">
                  {formatIL(alert.firstDate)} — {formatIL(alert.lastDate)}
                </span>
                {alert.ownerNames.length > 0 && (
                  <>
                    <span className="text-red-600">·</span>
                    <span className="text-red-600">
                      של {alert.ownerNames.join(", ")}
                    </span>
                  </>
                )}
              </div>
            ))}
          </div>

          <Button
            onClick={onOpenDemo}
            data-tour="group-alert-fix"
            className="mt-3 h-9 rounded-xl bg-red-600 hover:bg-red-700 text-white gap-2 text-xs"
          >
            <PlayCircle className="w-4 h-4" />
            הרצת דמו לחלוקה הוגנת
          </Button>
        </div>
      </div>
    </div>
  );
}