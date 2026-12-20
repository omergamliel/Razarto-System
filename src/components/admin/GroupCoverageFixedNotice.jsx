import React from "react";
import { CheckCircle2 } from "lucide-react";

// The "after the fix" state of the group-coverage alert: what the distribution
// tab looks like once the group has an active member again. Shown only by the
// unit-test walkthrough (src/lib/testing/demoTours.js) so the tour can spotlight
// it — the real card simply disappears when there is nothing to alert about.
export default function GroupCoverageFixedNotice() {
  return (
    <div
      data-tour="group-alert-fixed"
      className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 shadow-sm"
      dir="rtl"
    >
      <p className="text-sm font-bold text-emerald-800 flex items-center gap-1.5">
        <CheckCircle2 className="w-4 h-4" />
        ההתראה נעלמה — לקבוצה יש שוב משתמש פעיל
      </p>
      <p className="text-xs text-emerald-700 mt-1 leading-relaxed">
        בדיקת הכיסוי מחזירה אפס התראות וההודעה מוסרת ממרכז ההודעות. (הדגמת
        הסיור — לא בוצע שינוי בנתונים.)
      </p>
    </div>
  );
}