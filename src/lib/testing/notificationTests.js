import { computeNotificationEvents } from "@/components/sidebar/notificationEvents";
import { assert, assertEqual, recordStep } from "./assert";

// Demo data only — no entity is read or written. computeNotificationEvents is a
// pure snapshot diff, so it can be driven with hand-built lists.

const manager = { serial_id: -999, permissions: "Manager", full_name: "מנהל" };
const people = [
  { serial_id: 1, full_name: "דנה" },
  { serial_id: 2, full_name: "עומר" },
];

const requestsFor = (serialId, name, month, count) =>
  Array.from({ length: count }, (_, index) => ({
    id: `c-${serialId}-${index}`,
    serial_id: serialId,
    user_name: name,
    date: `${month}-${String(index + 1).padStart(2, "0")}`,
    status: "accepted",
  }));

const thresholdMessages = (events) =>
  events.filter((event) => event.title === "חריגה ממכסת האילוצים");

function testThresholdSingleGeneralMessage() {
  recordStep("שני עובדים חורגים מהסף באותו חודש");
  const requests = [
    ...requestsFor(1, "דנה", "2026-12", 3),
    ...requestsFor(2, "עומר", "2026-12", 3),
  ];

  const events = computeNotificationEvents({
    me: manager,
    allUsers: people,
    considerationRequests: requests,
    considerationThreshold: 2,
  });
  const messages = thresholdMessages(events);

  assertEqual(
    messages.length,
    1,
    "שני חורגים מקבלים הודעה כללית אחת בלבד (לא הודעה לכל עובד)",
  );
  assert(
    messages[0].body.includes("דנה") && messages[0].body.includes("עומר"),
    "ההודעה הכללית מפרטת את שמות החורגים",
  );
  assert(
    messages[0].body.includes("2"),
    "ההודעה מציינת את מספר האילוצים / החורגים",
  );

  recordStep("אותו מצב נבדק שוב (הרצה חוזרת)");
  const again = thresholdMessages(
    computeNotificationEvents({
      me: manager,
      allUsers: people,
      considerationRequests: requests,
      considerationThreshold: 2,
    }),
  );
  assertEqual(
    again.length,
    1,
    "הרצה חוזרת מחזירה אותה הודעה אחת (אותו מזהה) ולכן אינה מציפה את התיבה",
  );
  assertEqual(
    again[0].fingerprint,
    messages[0].fingerprint,
    "המזהה קבוע כל עוד קבוצת החורגים לא השתנתה",
  );

  recordStep("מתחת לסף — אין הודעה");
  const below = thresholdMessages(
    computeNotificationEvents({
      me: manager,
      allUsers: people,
      considerationRequests: requestsFor(1, "דנה", "2026-12", 2),
      considerationThreshold: 2,
    }),
  );
  assertEqual(below.length, 0, "עובד בדיוק על הסף אינו נחשב חריגה");

  recordStep("משתמש שאינו מנהל — אין הודעה");
  const asUser = thresholdMessages(
    computeNotificationEvents({
      me: { serial_id: 1, permissions: "RR" },
      allUsers: people,
      considerationRequests: requests,
      considerationThreshold: 2,
    }),
  );
  assertEqual(asUser.length, 0, "ההודעה מיועדת למנהל/אדמין בלבד");
}

function testGroupCoverageNotification() {
  const groupAlerts = [
    {
      symbol: "ת",
      count: 3,
      firstDate: "2027-01-05",
      lastDate: "2027-01-19",
      shiftIds: ["s1", "s2", "s3"],
    },
  ];
  const events = computeNotificationEvents({
    me: manager,
    allUsers: people,
    groupAlerts,
  });
  assertEqual(events.length, 1, "התראה אחת מומרת להודעת פופ־אפ אחת");
  assertEqual(events[0].type, "alert", "סוג ההודעה הוא התראה");
  assertEqual(
    events[0].actionTarget,
    "admin:distribution",
    "הכפתור בהודעה פותח את לשונית חלוקת המשמרות",
  );
  assert(
    events[0].fingerprint.includes("2027-01-19"),
    "המזהה כולל את טווח התאריכים כדי להתעדכן כשהמשמרות משתנות",
  );

  const asUser = computeNotificationEvents({
    me: { serial_id: 1, permissions: "RR" },
    allUsers: people,
    groupAlerts,
  });
  assertEqual(asUser.length, 0, "משתמש רגיל אינו מקבל את ההתראה");
}

export const notificationTests = [
  {
    id: "pure-threshold-single-message",
    name: "הודעה כללית אחת על חריגת אילוצים",
    description:
      "computeNotificationEvents: one general constraint-quota message",
    explanation:
      "בודק שהודעת 'חריגה ממכסת האילוצים' מוצגת למנהל כהודעה כללית אחת — גם כשכמה עובדים חורגים — שהיא יציבה בהרצה חוזרת, שאין הודעה מתחת לסף ושאינה מוצגת למי שאינו מנהל.",
    category: "pure",
    demo: "constraint-threshold",
    run: testThresholdSingleGeneralMessage,
  },
  {
    id: "pure-group-coverage-notification",
    name: "פופ־אפ על קבוצה ללא משתמש פעיל",
    description: "computeNotificationEvents: memberless group raises one popup",
    explanation:
      "בודק שהתראת 'קבוצה ללא משתמש פעיל' הופכת להודעת פופ־אפ אחת למנהל, עם כפתור שמפתח את לשונית חלוקת המשמרות, ושאינה מוצגת למשתמש רגיל.",
    category: "pure",
    run: testGroupCoverageNotification,
  },
];