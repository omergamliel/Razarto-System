import { computeNotificationEvents } from "@/components/sidebar/notificationEvents";
import { buildGroupAlertDemoWorld } from "@/lib/groupAlertDemoWorld";
import { todayKey } from "@/lib/utils";

// Interactive walkthroughs for unit tests — the same overlay the app's "סיור
// באתר" uses, driven over the REAL screens (notification panel, settings icon,
// distribution tab) instead of a modal full of cards.
//
// Each builder returns tour steps in the shape Home.jsx's AppTour expects, plus
// the demo state the surfaces need:
//   notif + notifMessages → the notification panel, showing exactly these
//     messages (built here from the real generator, so the wording is the
//     product's own).
//   control.badge         → the red counter drawn on the settings icon.
//   control.demoGroupAlert → the distribution tab's alert card: "before" shows
//     synthetic alerts from the demo world, "after" shows the fixed state.
//
// Read-only: the walkthrough never presses a button, and the demo world is an
// in-memory copy (see groupAlertDemoWorld.js).

const MANAGER = { serial_id: -999, permissions: "Manager", full_name: "מנהל" };

const asMessage = (event, id, fallback) => ({
  id,
  type: event?.type || fallback.type,
  title: event?.title || fallback.title,
  body: event?.body || fallback.body,
  actionLabel: event?.actionLabel || null,
  actionTarget: event?.actionTarget || null,
});

const adminControl = (demoGroupAlert) => ({
  open: "admin",
  adminTab: "distribution",
  demoGroupAlert,
});

// ---------------------------------------------------------------------------
// "קבוצה עם משמרות עתידיות ואין בה משתמש פעיל" — full alert → fix → after flow.
// ---------------------------------------------------------------------------
export function buildGroupCoverageTour({
  shifts = [],
  people = [],
  shiftGroups = [],
} = {}) {
  const world = buildGroupAlertDemoWorld({ shifts, people, shiftGroups });
  const alert = world.alerts[0] || null;
  const symbol = world.symbol;
  const count = alert?.count || world.shifts.length;
  const memberName = world.member.full_name;
  const process = "התראה: קבוצה ללא משתמש פעיל";

  const event = computeNotificationEvents({
    me: MANAGER,
    allUsers: world.people,
    shifts: world.shifts,
    groupAlerts: world.alerts,
  }).find((item) => item.type === "alert");

  const message = asMessage(event, "tour-group-alert", {
    type: "alert",
    title: `קבוצה ${symbol} ללא משתמש פעיל`,
    body: `${count} משמרות עתידיות בקבוצה ${symbol} ואין בה משתמש פעיל.`,
  });

  return [
    {
      selector: "notif-panel",
      process,
      title: "1. ההודעה במרכז ההודעות",
      body: `כשבקבוצה ${symbol} נשארות ${count} משמרות עתידיות ואין בה אף משתמש פעיל, המנהל מקבל הודעה אדומה עם מספר המשמרות וטווח התאריכים. הכפתור "לחלוקה הוגנת" מקפיץ ישר ללשונית חלוקת המשמרות. (הדגמה על עותק בזיכרון — לא בוצע שינוי בנתונים.)`,
      notif: true,
      notifMessages: [message],
      radius: 16,
    },
    {
      selector: "admin-settings",
      process,
      title: "2. הסימון על לוח הניהול",
      body: "אותה התראה מופיעה גם כמספר אדום על אייקון לוח הניהול שבכותרת — כך רואים שיש התראת שיבוץ גם בלי לפתוח את מרכז ההודעות. המספר מציין בכמה קבוצות חסר משתמש פעיל.",
      control: { badge: 1 },
      radius: 14,
    },
    {
      selector: "group-alert-card",
      process,
      title: "3. לפני התיקון — כרטיס ההתראה",
      body: `בלשונית "חלוקת משמרות" מפורט המצב: קבוצה ${symbol}, ${count} משמרות, טווח התאריכים ומי אחז בהן (${memberName}). זה בדיוק מה שהבדיקה מזהה — משמרות עתידיות שאין להן אף אחראי פעיל. (מוצג על עותק הדמו.)`,
      control: adminControl("before"),
      radius: 18,
    },
    {
      selector: "group-alert-fix",
      process,
      title: "4. תפריט התיקון — הכפתור",
      body: `מכאן ממשיכים לתיקון: "הרצת דמו לחלוקה הוגנת" פותח את תפריט התיקון שמחלק את המשמרות היתומות של קבוצה ${symbol} מחדש בין העובדים הפעילים. אפשרות נוספת היא להחזיר לקבוצה משתמש פעיל בלשונית "ניהול קבוצות". (בהדגמה לא נלחץ.)`,
      control: adminControl("before"),
      radius: 14,
    },
    {
      selector: "alert-fix-menu",
      process,
      title: "5. תפריט התיקון — החלוקה ההוגנת",
      body: `התפריט מריץ את אלגוריתם החלוקה ההוגנת רק על המשמרות שאיבדו אחראי פעיל — שאר המשמרות בטווח נשארות אצל מי שמחזיק בהן. כל משמרת כזו נבדקת מול כל עובד פעיל, והשיבוץ נבחר לפי הוגנות בכל סוג יום בנפרד — חג, סופ״ש, חמישי ויום רגיל — ולפי המרווח מהמשמרות הקרובות של מי שמקבל, כדי שהמשמרות יישארו מפוזרות ולא ייצברו אצל אדם אחד.`,
      control: adminControl("menu"),
      live: true,
      waitMs: 15000,
      radius: 18,
    },
    {
      selector: "alert-fix-shifts",
      process,
      title: "6. המשמרות לחלוקה",
      body: "כאן מוצגות רק המשמרות שצריכות שיבוץ — כל משמרת ללא אחראי פעיל, עם התאריך, סוג המשמרת ומי שהחזיק בה עד היום.",
      control: adminControl("menu"),
      live: true,
      waitMs: 15000,
      radius: 18,
    },
    {
      selector: "alert-fix-picks",
      process,
      title: "7. מי מקבל מה",
      body: "מתחת מוצגת הבחירה של האלגוריתם לכל משמרת: מי קיבל אותה, סוג המשמרת, והמרווח מהמשמרות הקרובות של מי שמחזיק בה — לפני (אצל האחראי הקודם) ואחרי. כך רואים שהמשמרת לא נפלה צמודה למשמרת אחרת של מי שקיבל אותה.",
      control: adminControl("menu"),
      live: true,
      waitMs: 15000,
      radius: 18,
    },
    {
      selector: "alert-fix-fairness",
      process,
      title: "8. הוגנות לכל משתמש — לפני ואחרי",
      body: "ולמטה טבלת ההוגנות: לכל עובד פעיל לפני ← אחרי בכל סוג יום בנפרד — חג, סופ״ש, חמישי ורגיל — וגם סך המשמרות והעומס. כך רואים בדיוק את מי התיקון מעמיס ומי מתאזן.",
      control: adminControl("menu"),
      live: true,
      waitMs: 15000,
      radius: 18,
    },
    {
      selector: "alert-fix-rerun",
      process,
      title: "9. הרצה מחדש — אפשר ללחוץ",
      body: `"הרצה מחדש" מריצה את האלגוריתם שוב עם הגרלה אחרת — חלוקה אחרת, הוגנת באותה מידה. התפריט פתוח לשימוש: גללו בו ולחצו "הרצה מחדש" — הרשימות והטבלה יתעדכנו. "אישור והחלה" כותב את השיבוץ (ורק אז נכתב משהו), ו"ביטול" סוגר בלי לגעת בכלום.`,
      control: adminControl("menu"),
      live: true,
      radius: 14,
    },
    {
      selector: "group-alert-fixed",
      process,
      title: "10. אחרי התיקון",
      body: `ברגע שלקבוצה ${symbol} יש שוב משתמש פעיל — או שהמשמרות שלה הוקצו מחדש לפעילים — בדיקת הכיסוי מחזירה אפס התראות והכרטיס נעלם מהלשונית. (בהדגמה בלבד; לא נכתב דבר.)`,
      control: adminControl("after"),
      radius: 18,
    },
    {
      selector: "notif-panel",
      process,
      title: "11. ההודעה מוסרת מהמרכז",
      body: "ההודעה במרכז ההודעות נמשכת אוטומטית ברגע שההתראה נעלמת, כך שלא נשארת תזכורת על מצב שכבר תוקן.",
      notif: true,
      notifMessages: [],
      radius: 16,
    },
  ];
}

// ---------------------------------------------------------------------------
// "חריגה ממכסת האילוצים" — one general manager message, on the real panel.
// ---------------------------------------------------------------------------
export function buildConstraintThresholdTour({ people = [], threshold = 0 } = {}) {
  const limit = Number(threshold) > 0 ? Number(threshold) : 3;
  const monthKey = todayKey().slice(0, 7);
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

  // limit+1 constraints each — both people are over the monthly quota.
  const requests = demoPeople.flatMap((person) =>
    Array.from({ length: limit + 1 }, (_, index) => ({
      id: `tour-c-${person.serial_id}-${index}`,
      serial_id: person.serial_id,
      user_name: person.full_name,
      date: `${monthKey}-${String(index + 1).padStart(2, "0")}`,
      status: "accepted",
    })),
  );

  const event = computeNotificationEvents({
    me: MANAGER,
    allUsers: demoPeople,
    considerationRequests: requests,
    considerationThreshold: limit,
  }).find((item) => item.title === "חריגה ממכסת האילוצים");

  const message = asMessage(event, "tour-threshold-alert", {
    type: "info",
    title: "חריגה ממכסת האילוצים",
    body: `שני עובדים חרגו ממכסת ${limit} אילוצים בחודש.`,
  });
  const process = "התראה: חריגה ממכסת האילוצים";
  const names = demoPeople.map((person) => person.full_name).join(" ו");

  return [
    {
      selector: "notif-panel",
      process,
      title: "1. ההודעה במרכז ההודעות",
      body: `כשעובדים חורגים ממכסת האילוצים החודשית (${limit} בחודש), המנהל מקבל הודעה כללית — כאן עבור ${names}. ההודעה מפרטת כמה חרגו, באיזה חודש ומי, כדי שאפשר לבדוק בלשונית "אילוצים". (הדגמה — לא בוצע שינוי בנתונים.)`,
      notif: true,
      notifMessages: [message],
      radius: 16,
    },
    {
      selector: "notif-panel",
      process,
      title: "2. הודעה אחת, לא הצפה",
      body: "גם כשכמה עובדים חורגים באותו חודש נשלחת הודעה אחת בלבד: היא מתעדכנת (ולא מתווספת) כשמצב החריגה משתנה, ונמשכת כשאין יותר חריגות. האילוצים עצמם תקפים — ההודעה רק מיידעת.",
      notif: true,
      notifMessages: [message],
      radius: 16,
    },
  ];
}