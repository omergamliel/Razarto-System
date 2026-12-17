import { addDays, format } from "date-fns";
import { findGroupCoverageAlerts } from "@/lib/groupCoverageAlerts";
import { computeNotificationEvents } from "@/components/sidebar/notificationEvents";

// Interactive, step-by-step demos for a few unit tests.
//
// Every scenario reads the REAL entities once, copies what it needs into plain
// in-memory objects and mutates only those copies. No entity record is ever
// created, updated or deleted by a demo — the result is a list of steps the UI
// can walk through, each showing what the code under test produced.

const iso = (date) => format(date, "yyyy-MM-dd");
const copy = (rows) => (rows || []).map((row) => ({ ...row }));

const todayIso = () => iso(new Date());

// ---------------------------------------------------------------------------
// Scenario 1 — "קבוצה עם משמרות עתידיות ואין בה משתמש פעיל".
// Mirrors pure-group-coverage-alerts, but on a world built from the manager's
// own data so the demo feels real.
// ---------------------------------------------------------------------------
export function buildGroupCoverageDemo({
  shifts = [],
  people = [],
  shiftGroups = [],
  today = todayIso(),
}) {
  const future = (shifts || []).filter(
    (shift) => shift.start_date && shift.start_date >= today,
  );

  // The most convincing world is a real group whose active member still owns
  // future shifts; anything missing falls back to demo values so the scenario
  // always runs (even on an empty system).
  const candidates = (shiftGroups || [])
    .filter((group) => group.symbol && group.serial_id != null)
    .map((group) => ({
      group,
      member:
        (people || []).find(
          (person) => Number(person.serial_id) === Number(group.serial_id),
        ) || null,
      owned: future.filter(
        (shift) => Number(shift.original_user_id) === Number(group.serial_id),
      ),
    }))
    .sort((a, b) => b.owned.length - a.owned.length);

  const pick = candidates[0] || null;
  const symbol = pick?.group.symbol || "א";
  const member = pick?.member || {
    serial_id: -1,
    full_name: "עובד דמו",
    sign: symbol,
  };
  const realOwned = pick?.owned || [];

  const demoShifts = realOwned.length
    ? realOwned.slice(0, 3).map((shift, index) => ({
        ...shift,
        id: `demo-shift-${index + 1}`,
        original_user_id: member.serial_id,
      }))
    : [7, 14, 21].map((offset, index) => ({
        id: `demo-shift-${index + 1}`,
        start_date: iso(addDays(new Date(`${today}T00:00:00`), offset)),
        original_user_id: member.serial_id,
      }));

  // The demo world: the chosen group is active with `member` in it.
  const worldPeople = copy(people).filter(
    (person) => Number(person.serial_id) !== Number(member.serial_id),
  );
  worldPeople.push({ ...member, sign: symbol });
  const activeWorld = copy(shiftGroups).filter(
    (group) => group.symbol !== symbol,
  );
  activeWorld.push({
    ...(pick?.group || { symbol }),
    symbol,
    active: true,
    serial_id: member.serial_id,
  });

  const steps = [];

  steps.push({
    title: "עולם הדמו נבנה מהנתונים האמיתיים",
    description:
      "הדמו קורא את הקבוצות, האנשים והמשמרות הקיימים ומעתיק אותם לזיכרון. שום רשומה לא נוצרת או משתנה.",
    tone: "info",
    items: [
      { label: "קבוצה", value: symbol },
      { label: "חבר פעיל", value: `${member.full_name} (#${member.serial_id})` },
      {
        label: "משמרות בעותק הדמו",
        value: `${demoShifts.length}${realOwned.length ? " — עותק של משמרות אמיתיות" : " — נוצרו בדמו"}`,
      },
    ],
  });

  const alertsBefore = findGroupCoverageAlerts({
    shifts: demoShifts,
    people: worldPeople,
    shiftGroups: activeWorld,
    today,
  });
  steps.push({
    title: "מצב תקין — אין התראה",
    description:
      "כל עוד יש בקבוצה משתמש פעיל, בדיקת הכיסוי לא מחזירה התראה.",
    tone: "ok",
    items: [
      { label: "התראות", value: String(alertsBefore.length) },
      { label: "משמרות ללא אחראי", value: "0" },
    ],
  });

  // Deactivating the member happens on the copy only.
  const brokenWorld = activeWorld.map((group) =>
    group.symbol === symbol
      ? { ...group, active: false, serial_id: null }
      : group,
  );
  const alertsBroken = findGroupCoverageAlerts({
    shifts: demoShifts,
    people: worldPeople,
    shiftGroups: brokenWorld,
    today,
  });
  const alert = alertsBroken[0];
  steps.push({
    title: "מכבים את החבר הפעיל (רק בעותק)",
    description:
      "עכשיו יש לקבוצה משמרות עתידיות ואין בה אף משתמש פעיל — בדיוק המקרה שההתראה נועדה לתפוס.",
    tone: alert ? "alert" : "ok",
    items: [
      { label: "התראות שהתקבלו", value: String(alertsBroken.length) },
      { label: "משמרות ללא אחראי", value: alert ? String(alert.count) : "0" },
      {
        label: "טווח תאריכים",
        value: alert ? `${alert.firstDate} — ${alert.lastDate}` : "—",
      },
    ],
  });

  const events = computeNotificationEvents({
    me: { serial_id: -999, permissions: "Manager" },
    allUsers: worldPeople,
    shifts: demoShifts,
    groupAlerts: alertsBroken,
  });
  steps.push({
    title: "ההודעה שמופיעה למנהל",
    description:
      "מחולל ההתראות הופך את הבדיקה להודעה בסרגל ההודעות, עם כפתור שפותח את לשונית חלוקת המשמרות.",
    tone: "info",
    items: events.length
      ? events.map((event) => ({ label: event.title, value: event.body }))
      : [{ label: "הודעות", value: "אין" }],
  });

  const fixedWorld = brokenWorld.map((group) =>
    group.symbol === symbol
      ? { ...group, active: true, serial_id: member.serial_id }
      : group,
  );
  const alertsFixed = findGroupCoverageAlerts({
    shifts: demoShifts,
    people: worldPeople,
    shiftGroups: fixedWorld,
    today,
  });
  steps.push({
    title: "מפעילים חבר חדש — ההתראה נעלמת",
    description:
      "ברגע שיש בקבוצה משתמש פעיל הבדיקה מחזירה אפס התראות, וההודעה מוסרת מהסרגל.",
    tone: "ok",
    items: [
      { label: "התראות", value: String(alertsFixed.length) },
      { label: "שינוי בנתוני המערכת", value: "אין — הכול בזיכרון" },
    ],
  });

  return {
    title: "דמו: קבוצה ללא משתמש פעיל",
    subtitle: "קבוצה עם משמרות עתידיות שאין להן אחראי",
    steps,
  };
}

// ---------------------------------------------------------------------------
// Scenario 2 — "חריגה ממכסת האילוצים": one general manager message.
// ---------------------------------------------------------------------------
export function buildConstraintThresholdDemo({
  people = [],
  threshold = 0,
}) {
  const limit = Number(threshold) > 0 ? Number(threshold) : 3;
  const monthKey = todayIso().slice(0, 7);

  const picked = (people || [])
    .filter((person) => person.serial_id != null)
    .slice(0, 2);
  const demoPeople =
    picked.length === 2
      ? picked.map((person) => ({
          serial_id: person.serial_id,
          full_name: person.full_name || `#${person.serial_id}`,
        }))
      : [
          { serial_id: -1, full_name: "עובד דמו א׳" },
          { serial_id: -2, full_name: "עובד דמו ב׳" },
        ];

  // limit+1 requests each — both users are over the monthly quota.
  const fakeRequests = demoPeople.flatMap((person) =>
    Array.from({ length: limit + 1 }, (_, index) => ({
      id: `demo-c-${person.serial_id}-${index}`,
      serial_id: person.serial_id,
      user_name: person.full_name,
      date: `${monthKey}-${String(index + 1).padStart(2, "0")}`,
      status: "accepted",
    })),
  );

  const events = computeNotificationEvents({
    me: { serial_id: -999, permissions: "Manager" },
    allUsers: demoPeople,
    considerationRequests: fakeRequests,
    considerationThreshold: limit,
  });
  const messages = events.filter(
    (event) => event.title === "חריגה ממכסת האילוצים",
  );

  const steps = [];

  steps.push({
    title: "שני עובדים אמיתיים מהמערכת",
    description:
      "הדמו לוקח שני משתמשים קיימים (או עובדי דמו אם אין) כדי להדגים חריגה של יותר מאדם אחד.",
    tone: "info",
    items: demoPeople.map((person) => ({
      label: person.full_name,
      value: `#${person.serial_id}`,
    })),
  });

  steps.push({
    title: `לכל אחד נוצרים ${limit + 1} אילוצים בחודש ${monthKey}`,
    description: `הסף המוגדר הוא ${limit} אילוצים בחודש. האילוצים נוצרים בזיכרון בלבד.`,
    tone: "info",
    items: demoPeople.map((person) => ({
      label: person.full_name,
      value: `${limit + 1} אילוצים (מעל הסף)`,
    })),
  });

  steps.push({
    title: "מה מחולל ההתראות מחזיר",
    description:
      "למרות ששני עובדים חרגו, המנהל מקבל הודעה כללית אחת — לא הודעה לכל עובד.",
    tone: messages.length === 1 ? "ok" : "alert",
    items: [
      { label: "הודעות חריגה", value: String(messages.length) },
      {
        label: messages[0]?.title || "—",
        value: messages[0]?.body || "לא נוצרה הודעה",
      },
    ],
  });

  steps.push({
    title: "למה זה לא מציף את תיבת ההודעות",
    description:
      "ההודעה מזוהה לפי קבוצת החורגים, כך שהיא מוצגת פעם אחת ומוחלפת (לא מתווספת) כשמצב החריגה משתנה.",
    tone: "ok",
    items: [
      { label: "שינוי בנתוני המערכת", value: "אין — הכול בזיכרון" },
      { label: "הודעות בתיבה", value: "אחת" },
    ],
  });

  return {
    title: "דמו: חריגה ממכסת האילוצים",
    subtitle: "הודעה כללית אחת למנהל, גם כשכמה עובדים חורגים",
    steps,
  };
}