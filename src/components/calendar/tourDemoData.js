import { addDays, format } from "date-fns";

// --- Guided-walkthrough demo data ---------------------------------------
// The tour (AppTour in Home.jsx) opens the REAL creation modals so it can
// spotlight their actual buttons — nothing is described only in copy. These
// fictional shifts/coverages feed those modals while `tourDemo` is on, so the
// modals render fully populated without ever touching the backend (their data
// queries are gated on !demoMode) and without showing any real shift. The
// tour's full-screen click-blocker (z 100000) sits above these overlays, so
// none of their action buttons can actually fire — the walkthrough stays
// strictly read-only. Serial ids sit far outside the real id range.
export const TOUR_DEMO_ME = {
  serial_id: 900000,
  full_name: "דוד לוי",
  email: "demo.me@razarto.tour",
  permissions: "User",
};

// Build the walkthrough's fictional shifts fresh every time a demo modal opens,
// dated to *today*. A date frozen once at module load goes stale the moment the
// session crosses midnight (or the bundle is reused across days): the demo shift
// then reads as "past" / "not today", which hides the date-gated buttons — "הצע
// מתנה" needs isTodayShift, and ראש בראש / כיסוי need a non-past shift — so the
// step's spotlight target never mounts and the tour skips it with no tooltip.
// Recomputing per open keeps every date-gated button present.
export function buildTourDemoShifts() {
  const today = format(new Date(), "yyyy-MM-dd");
  const base = {
    role: "כונן",
    start_date: today,
    end_date: today,
    start_time: "09:00",
    end_time: "17:00",
  };
  return {
    // A plain white shift owned by someone ELSE, starting today →
    // ShiftDetailsModal shows "ראש בראש" + "הצע לקחת את המשמרת במתנה".
    otherShift: {
      ...base,
      id: "tour-other",
      original_user_id: 900001,
      original_user_name: "שמואל כהן",
      user_name: "שמואל כהן",
      department: "א",
      status: "assigned",
    },
    // A plain white shift owned by the demo user → ShiftDetailsModal shows "בקשת
    // החלפה מלאה או חלקית"; also feeds ShiftActionModal and SwapRequestModal.
    ownShift: {
      ...base,
      id: "tour-own",
      original_user_id: TOUR_DEMO_ME.serial_id,
      original_user_name: TOUR_DEMO_ME.full_name,
      user_name: TOUR_DEMO_ME.full_name,
      department: "א",
      status: "assigned",
    },
    // A shift with one already-approved coverage window → feeds AcceptSwapModal
    // so its coverage slider and "אשר כיסוי" button render against real-looking
    // data.
    partialShift: {
      ...base,
      id: "tour-partial",
      original_user_id: 900002,
      original_user_name: "יעל ישראלי",
      user_name: "יעל ישראלי",
      department: "ב",
      status: "partial",
      coverageType: "partial",
      // An explicit open Partial request so AcceptSwapModal resolves the request
      // as "partial" and draws the coverage scale (rather than falling back to a
      // full-coverage view): נועה already holds 09:00–12:00, leaving 12:00–17:00
      // as an open gap on the timeline.
      active_request: {
        id: "tour-partial-req",
        request_type: "Partial",
        status: "Partially_Covered",
        req_start_date: today,
        req_start_time: "09:00",
        req_end_date: today,
        req_end_time: "17:00",
      },
      coverages: [
        {
          id: "tour-cov-1",
          covering_user_id: 900004,
          covering_name: "נועה ביטון",
          covering_user_name: "נועה ביטון",
          cover_start_date: today,
          cover_start_time: "09:00",
          cover_end_date: today,
          cover_end_time: "12:00",
          status: "Approved",
        },
      ],
    },
    // A few future full shifts owned by the demo user, offered as the "give in
    // exchange" options inside HeadToHeadSelectorModal's demo list.
    myShifts: [
      {
        ...base,
        id: "tour-my-1",
        start_date: format(addDays(new Date(), 3), "yyyy-MM-dd"),
        end_date: format(addDays(new Date(), 3), "yyyy-MM-dd"),
        original_user_id: TOUR_DEMO_ME.serial_id,
        original_user_name: TOUR_DEMO_ME.full_name,
        user_name: TOUR_DEMO_ME.full_name,
        department: "א",
        status: "Active",
      },
      {
        ...base,
        id: "tour-my-2",
        start_date: format(addDays(new Date(), 8), "yyyy-MM-dd"),
        end_date: format(addDays(new Date(), 8), "yyyy-MM-dd"),
        original_user_id: TOUR_DEMO_ME.serial_id,
        original_user_name: TOUR_DEMO_ME.full_name,
        user_name: TOUR_DEMO_ME.full_name,
        department: "א",
        status: "Active",
      },
    ],
  };
}