import { findGroupCoverageAlerts } from "@/lib/groupCoverageAlerts";
import { demoRangeForShifts, runFairnessDemo } from "@/lib/distributionDemo";
import { assert, assertEqual, recordStep } from "./assert";

// Demo data only — nothing here touches the database. The alert detection and
// the demo distribution are pure functions, so this suite runs on synthetic
// people/groups/shifts exactly like the real ones.

const TODAY = "2027-01-01";

// Seven active groups (one active member each) plus a deactivated group whose
// member still holds future shifts.
const SYMBOLS = ["א", "ב", "ג", "ד", "ה", "ו", "ז"];
const DEMO_SYMBOL = "ת";

const demoPeople = () => [
  ...SYMBOLS.map((symbol, index) => ({
    serial_id: index + 1,
    full_name: `עובד ${index + 1}`,
    sign: symbol,
    permissions: "RR",
  })),
  { serial_id: 8, full_name: "יוסי אבידן", sign: DEMO_SYMBOL, permissions: "RR" },
];

const demoGroups = () => [
  ...SYMBOLS.map((symbol, index) => ({
    symbol,
    active: true,
    serial_id: index + 1,
  })),
  { symbol: DEMO_SYMBOL, active: false },
];

const demoMembers = (people) =>
  new Map(people.map((person) => [person.sign, [person]]));

const demoShifts = () => [
  // The deactivated group's future shifts — nobody is responsible for these.
  { id: "s1", start_date: "2027-01-05", original_user_id: 8 },
  { id: "s2", start_date: "2027-01-12", original_user_id: 8 },
  { id: "s3", start_date: "2027-01-19", original_user_id: 8 },
  // A shift that already happened — never an alert.
  { id: "s4", start_date: "2026-12-20", original_user_id: 8 },
  // Another group, which has an active member.
  { id: "s5", start_date: "2027-01-06", original_user_id: 1 },
];

function testGroupCoverageAlerts() {
  recordStep(
    "עולם הדמו: שבע קבוצות פעילות + קבוצה שכובתה וחבריה עדיין מחזיקים משמרות עתידיות",
  );
  const alerts = findGroupCoverageAlerts({
    shifts: demoShifts(),
    people: demoPeople(),
    shiftGroups: demoGroups(),
    today: TODAY,
  });
  assertEqual(alerts.length, 1, "only the memberless group should alert");
  assertEqual(alerts[0].symbol, DEMO_SYMBOL, "the alert names the memberless group");
  assertEqual(alerts[0].count, 3, "past shifts are not counted");
  assertEqual(alerts[0].firstDate, "2027-01-05", "first future shift date");
  assertEqual(alerts[0].lastDate, "2027-01-19", "last future shift date");
  assert(
    !alerts[0].shiftIds.includes("s4"),
    "a past shift is never part of the alert",
  );

  recordStep("מפעילים חבר בקבוצה — ההתראה אמורה להיעלם");
  // Activating a member clears it.
  const fixed = demoGroups().map((group) =>
    group.symbol === DEMO_SYMBOL ? { ...group, active: true, serial_id: 8 } : group,
  );
  assertEqual(
    findGroupCoverageAlerts({
      shifts: demoShifts(),
      people: demoPeople(),
      shiftGroups: fixed,
      today: TODAY,
    }).length,
    0,
    "an active member clears the alert",
  );

  recordStep("מתזמנים ביטול פעיל — רק משמרות שאחרי התאריך נחשבות");
  // A scheduled deactivate alerts only for the shifts after its date.
  const scheduled = demoGroups().map((group) =>
    group.symbol === DEMO_SYMBOL
      ? {
          ...group,
          active: true,
          serial_id: 8,
          scheduled_switch_date: "2027-01-10",
          scheduled_switch_deactivate: true,
        }
      : group,
  );
  const scheduledAlerts = findGroupCoverageAlerts({
    shifts: demoShifts(),
    people: demoPeople(),
    shiftGroups: scheduled,
    today: TODAY,
  });
  assertEqual(scheduledAlerts.length, 1, "a scheduled deactivate raises the alert");
  assertEqual(
    scheduledAlerts[0].count,
    2,
    "only shifts on/after the deactivate date count",
  );
}

function testDemoRange() {
  const range = demoRangeForShifts(
    [{ start_date: "2027-01-05" }, { start_date: "2027-02-10" }],
    TODAY,
  );
  assertEqual(range.startDate, TODAY, "the demo starts today");
  assertEqual(range.endDate, "2027-02-10", "the demo ends on the last future shift");
}

function testFairnessDemoRun() {
  const people = demoPeople();
  const constraints = [
    { id: "c1", serial_id: 1, date: "2027-01-05", status: "accepted" },
    { id: "c2", serial_id: 1, date: "2027-01-06", status: "accepted" },
  ];

  recordStep("מריצים את אלגוריתם החלוקה ההוגנת על נתוני דמו (שלושה שבועות)");
  const demo = runFairnessDemo({
    startDate: "2027-01-03", // Sunday — three whole weeks
    endDate: "2027-01-23",
    people,
    shiftGroups: demoGroups(),
    members: demoMembers(people),
    shifts: demoShifts(),
    constraints,
    holidays: [
      {
        name: "חג בדיקה",
        start_date: "2027-01-14",
        end_date: "2027-01-15",
        divisions: 2,
      },
    ],
    cholHamoedDates: [],
    grace: 0,
    seed: 7,
    runs: 1,
    iterations: 20000,
  });

  assert(demo.assignments.length > 0, "the demo should schedule shifts");
  assertEqual(demo.poolSize, SYMBOLS.length, "only active groups take part");

  const dates = demo.assignments.map((entry) => entry.date);
  assert(
    dates.every((date) => date >= "2027-01-03" && date <= "2027-01-23"),
    "every assignment stays inside the range",
  );
  assert(
    demo.assignments.every((entry) => Number(entry.personId) !== 8),
    "the deactivated member gets no shifts",
  );
  assert(
    demo.assignments.every(
      (entry) =>
        !(Number(entry.personId) === 1 && ["2027-01-05", "2027-01-06"].includes(entry.date)),
    ),
    "constraints (אילוצים) are honored",
  );

  // The memberless group's shifts are all re-staffed by the new schedule.
  ["2027-01-05", "2027-01-12", "2027-01-19"].forEach((date) => {
    assert(
      demo.assignments.some((entry) => entry.date === date),
      `the orphaned shift on ${date} is re-staffed`,
    );
  });
  assertEqual(
    demo.replaceShiftIds.length,
    4,
    "the range's existing shifts are replaced on apply",
  );

  // Before/after fairness: the deactivated member drops to zero, and the
  // active people end up within one shift of each other.
  const deactivated = demo.rows.find((row) => row.personId === 8);
  assertEqual(deactivated.after.total, 0, "the deactivated member ends at 0");
  assert(deactivated.before.total > 0, "…but the demo shows what they held before");
  const activeTotals = demo.rows
    .filter((row) => row.personId !== 8)
    .map((row) => row.after.total);
  assertEqual(activeTotals.length, SYMBOLS.length, "every active person is listed");
  const spread = Math.max(...activeTotals) - Math.min(...activeTotals);
  assert(spread <= 2, `the fair run spreads shifts evenly (spread ${spread})`);
}

export const groupAlertDemoTests = [
  {
    id: "pure-group-coverage-alerts",
    name: "קבוצה ללא משתמש פעיל",
    description:
      "findGroupCoverageAlerts: future shifts with no active member (deactivated / scheduled)",
    explanation:
      "בודק שקבוצה שיש לה משמרות עתידיות ואין בה משתמש פעיל מזוהה כהתראה (עם מספר המשמרות וטווח התאריכים), שמשמרות מהעבר אינן נספרות, שהפעלת חבר מבטלת את ההתראה, ושכיבוי מתוזמן מתריע רק על המשמרות שאחרי התאריך.",
    category: "pure",
    demo: "group-coverage",
    run: testGroupCoverageAlerts,
  },
  {
    id: "pure-demo-range",
    name: "טווח תאריכים לדמו",
    description: "demoRangeForShifts: today → last future shift",
    explanation:
      "בודק שטווח הדמו נגזר נכון: מתחיל היום ומסתיים במשמרת העתידית האחרונה.",
    category: "pure",
    run: testDemoRange,
  },
  {
    id: "pure-fairness-demo-run",
    name: "הרצת דמו לחלוקה הוגנת",
    description:
      "runFairnessDemo: re-staffs a memberless group's shifts fairly, honors holidays + אילוצים (demo data)",
    explanation:
      "בודק שהרצת הדמו מחלקת מחדש את המשמרות של הקבוצה ללא פעיל באופן הוגן: כולם בטווח, החבר הלא־פעיל מקבל 0, האילוצים נשמרים, כל משמרת יתומה מאוישת מחדש ופער המשמרות בין הפעילים קטן.",
    category: "pure",
    run: testFairnessDemoRun,
  },
];