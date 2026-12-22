import { addDays, differenceInCalendarDays, format, subMonths } from "date-fns";
import { distributeShiftsBest } from "@/components/calendar/shiftDistributionAlgorithm";
import { buildHolidayUserPool } from "@/components/admin/distributionHolidayPool";
import {
  CATEGORY_WEIGHT,
  categorizeDay,
} from "@/components/calendar/distributionCore";
import { activeMemberSerialIdOnDate, todayKey } from "@/lib/utils";
import {
  findGroupCoverageAlerts,
  groupsBySymbol,
} from "@/lib/groupCoverageAlerts";

// A "demo" run of the fair distribution, used by the group-coverage alert:
// the same algorithm the distribution tab runs, tuned for maximum fairness
// (holidays + ordinary days + constraints), computed on the future calendar and
// shown as a before/after fairness list. Nothing is written here — the caller
// applies the result. Pure apart from the algorithm itself, so the unit tests
// can run it on demo data.

const dayKey = (value) => String(value || "").slice(0, 10);
const ROTATION_ROLES = ["RR", "Manager"];

// The future the demo covers: from today to the last future shift on the
// calendar (capped, so a far-away shift can't make the run crawl).
export function demoRangeForShifts(shifts = [], today = todayKey(), maxDays = 210) {
  const from = dayKey(today);
  const future = (shifts || [])
    .map((shift) => dayKey(shift?.start_date))
    .filter((key) => key && key >= from)
    .sort();
  const last = future[future.length - 1];
  const base = new Date(`${from}T00:00:00`);
  const cap = format(addDays(base, maxDays), "yyyy-MM-dd");
  if (!last) return { startDate: from, endDate: cap };
  return { startDate: from, endDate: last < cap ? last : cap };
}

const emptyCounts = () => ({
  total: 0,
  holidays: 0,
  weekends: 0,
  thursdays: 0,
  regular: 0,
  load: 0,
});

const addDay = (counts, key, holidayByDate) => {
  const category = categorizeDay(key, holidayByDate);
  counts[category] += 1;
  counts.total += 1;
  counts.load += CATEGORY_WEIGHT[category];
};

/**
 * Run the maximum-fairness demo over [startDate, endDate].
 *
 * @param {Array} people       AuthorizedPerson rows
 * @param {Array|Map} shiftGroups  ShiftGroup rows (or symbol → row map)
 * @param {Map} members        symbol → that group's members
 * @param {Array} shifts       shifts joined with `original_user_id`
 * @param {Array} constraints  ConsiderationRequest rows (status !== rejected)
 * @param {Array} holidays     dated ranges {name, start_date, end_date, divisions, division_breaks}
 * @param {Iterable} cholHamoedDates
 * @returns the new assignments plus per-person before/after fairness
 */
export function runFairnessDemo({
  startDate,
  endDate,
  people = [],
  shiftGroups = [],
  members = new Map(),
  shifts = [],
  constraints = [],
  holidays = [],
  cholHamoedDates = [],
  grace = 0,
  historyMonths = 6,
  seed = 1,
  overwrite = true,
  // true = fix only: re-staff the shifts whose owner's group has no active
  // member and leave every other shift in the range exactly where it is.
  // false = a fresh distribution over the whole range.
  onlyOrphans = false,
  runs = 2,
  iterations = 250000,
  maxChagShares = 2,
} = {}) {
  const groups = groupsBySymbol(shiftGroups);
  const peopleBySerial = new Map(
    (people || []).map((person) => [Number(person.serial_id), person]),
  );

  const activeRequests = (constraints || []).filter(
    (request) =>
      request &&
      request.status !== "rejected" &&
      request.serial_id != null &&
      request.date,
  );
  const rawProtected = new Map();
  activeRequests.forEach((request) => {
    const id = Number(request.serial_id);
    if (!rawProtected.has(id)) rawProtected.set(id, new Set());
    rawProtected.get(id).add(dayKey(request.date));
  });

  const reps = [];
  const protectedDates = new Map();
  const repInfo = new Map();
  const ownerRemap = new Map();
  const addProtected = (repSerial, dates) => {
    if (!dates || dates.size === 0) return;
    if (!protectedDates.has(repSerial)) protectedDates.set(repSerial, new Set());
    const set = protectedDates.get(repSerial);
    dates.forEach((date) => set.add(date));
  };

  groups.forEach((group, symbol) => {
    const repSerial = activeMemberSerialIdOnDate(group, startDate);
    if (repSerial == null) return; // the group has no active member
    const rep = peopleBySerial.get(Number(repSerial));
    if (!rep || !ROTATION_ROLES.includes(rep.permissions) || rep.sign !== symbol)
      return;
    reps.push(rep);
    const repKey = Number(repSerial);

    const isDeactivate =
      !!group.scheduled_switch_date && !!group.scheduled_switch_deactivate;
    const deactivateDate = isDeactivate ? group.scheduled_switch_date : null;
    const hasSwitch =
      !!group.scheduled_switch_date &&
      !isDeactivate &&
      group.scheduled_switch_serial_id != null;
    const switchDate = hasSwitch ? group.scheduled_switch_date : null;
    const incomingSerial = hasSwitch
      ? Number(group.scheduled_switch_serial_id)
      : null;
    const outgoingSerial =
      group.active && group.serial_id != null ? Number(group.serial_id) : null;

    repInfo.set(repKey, { switchDate, incomingSerial });
    ownerRemap.set(repKey, repKey);
    if (outgoingSerial != null) ownerRemap.set(outgoingSerial, repKey);
    if (incomingSerial != null) ownerRemap.set(incomingSerial, repKey);

    if (hasSwitch && incomingSerial != null) {
      if (outgoingSerial != null) {
        addProtected(
          repKey,
          new Set(
            [...(rawProtected.get(outgoingSerial) || [])].filter(
              (date) => date < switchDate,
            ),
          ),
        );
      }
      addProtected(
        repKey,
        new Set(
          [...(rawProtected.get(incomingSerial) || [])].filter(
            (date) => date >= switchDate,
          ),
        ),
      );
      if (grace > 0) {
        const graceSet = new Set();
        const base = new Date(switchDate);
        for (let i = 0; i < grace; i++) {
          graceSet.add(format(addDays(base, i), "yyyy-MM-dd"));
        }
        addProtected(repKey, graceSet);
      }
    } else if (isDeactivate) {
      addProtected(
        repKey,
        new Set(
          [...(rawProtected.get(repKey) || [])].filter(
            (date) => date < deactivateDate,
          ),
        ),
      );
      const gone = new Set();
      let cursor = new Date(
        deactivateDate > startDate ? deactivateDate : startDate,
      );
      const rangeEnd = new Date(endDate);
      while (cursor <= rangeEnd) {
        gone.add(format(cursor, "yyyy-MM-dd"));
        cursor = addDays(cursor, 1);
      }
      addProtected(repKey, gone);
    } else {
      addProtected(repKey, rawProtected.get(repKey));
    }
  });

  if (reps.length === 0) {
    throw new Error(
      "אין עובדים פעילים בקבוצות — לא ניתן להריץ דמו של חלוקה הוגנת.",
    );
  }

  const inRangeShifts = (shifts || []).filter(
    (shift) => shift.start_date >= startDate && shift.start_date <= endDate,
  );
  // The fix runs on the alert's OWN list of shifts without an active owner, so
  // the menu can never disagree with the alert card it was opened from. Every
  // other shift in the range is handed to the algorithm as a fixed day: it
  // stays with its owner and only fills the gaps around it.
  const orphanIds = new Set();
  if (onlyOrphans) {
    findGroupCoverageAlerts({
      shifts: inRangeShifts,
      people,
      shiftGroups: groups,
      today: startDate,
    }).forEach((alert) => {
      (alert.shiftIds || []).forEach((id) => orphanIds.add(id));
    });
  }
  const orphanShifts = inRangeShifts.filter((shift) => orphanIds.has(shift.id));
  const keptShifts = inRangeShifts.filter((shift) => !orphanIds.has(shift.id));
  const seedShifts = onlyOrphans
    ? (shifts || []).filter((shift) => !orphanIds.has(shift.id))
    : overwrite
      ? (shifts || []).filter(
          (shift) => !(shift.start_date >= startDate && shift.start_date <= endDate),
        )
      : shifts || [];
  const remappedShifts = seedShifts.map((shift) => {
    const owner = Number(shift.original_user_id);
    const mapped = ownerRemap.get(owner);
    return mapped != null && mapped !== owner
      ? { ...shift, original_user_id: mapped }
      : shift;
  });

  const historyWindow = Math.max(0, Math.floor(Number(historyMonths)) || 0);
  const priorJustice = new Map();
  if (historyWindow > 0) {
    const historyStart = format(subMonths(new Date(startDate), historyWindow), "yyyy-MM-dd");
    (shifts || []).forEach((shift) => {
      const key = dayKey(shift.start_date);
      if (!key || key < historyStart || key >= startDate) return;
      const repKey = ownerRemap.get(Number(shift.original_user_id));
      if (repKey == null) return;
      priorJustice.set(repKey, (priorJustice.get(repKey) || 0) + 1);
    });
  }

  const holidayUsers = buildHolidayUserPool({
    groups,
    members,
    rawProtected,
    shifts: seedShifts,
    startDate,
    endDate,
    grace,
  });

  const distribution = distributeShiftsBest(
    {
      people: reps,
      existingShifts: remappedShifts,
      startDate,
      endDate,
      holidays,
      cholHamoedDates,
      holidayUsers,
      protectedDates,
      priorJustice,
      seed,
      maxChagShares,
    },
    { runs, seed, iterations },
  );

  // Hand shifts on/after a scheduled switch to the incoming member.
  const assignments = distribution.assignments.map((entry) => {
    const info = repInfo.get(Number(entry.personId));
    if (info?.switchDate && info.incomingSerial != null && entry.date >= info.switchDate) {
      return { date: entry.date, personId: info.incomingSerial };
    }
    return entry;
  });

  const holidayByDate = new Set();
  (holidays || []).forEach((holiday) => {
    const first = new Date(`${holiday.start_date}T00:00:00`);
    const last = new Date(`${holiday.end_date || holiday.start_date}T00:00:00`);
    if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime())) return;
    for (const day = first; day <= last; day.setDate(day.getDate() + 1)) {
      const key = format(day, "yyyy-MM-dd");
      if (key >= startDate && key <= endDate) holidayByDate.add(key);
    }
  });
  [...(cholHamoedDates || [])].forEach((key) => {
    const day = dayKey(key);
    if (day >= startDate && day <= endDate) holidayByDate.add(day);
  });

  const beforeById = new Map();
  const afterById = new Map();
  inRangeShifts.forEach((shift) => {
    const id = Number(shift.original_user_id);
    if (!Number.isFinite(id)) return;
    if (!beforeById.has(id)) beforeById.set(id, emptyCounts());
    addDay(beforeById.get(id), dayKey(shift.start_date), holidayByDate);
  });
  // A fix leaves most shifts where they are — they still count for their owner
  // in the "after" column, so the fairness table describes the real calendar.
  keptShifts.forEach((shift) => {
    const id = Number(shift.original_user_id);
    if (!Number.isFinite(id)) return;
    if (!afterById.has(id)) afterById.set(id, emptyCounts());
    addDay(afterById.get(id), dayKey(shift.start_date), holidayByDate);
  });
  assignments.forEach((entry) => {
    const id = Number(entry.personId);
    if (!Number.isFinite(id)) return;
    if (!afterById.has(id)) afterById.set(id, emptyCounts());
    addDay(afterById.get(id), dayKey(entry.date), holidayByDate);
  });

  const poolIds = (holidayUsers.people?.length ? holidayUsers.people : reps).map(
    (person) => Number(person.serial_id),
  );
  const ids = [...new Set([...poolIds, ...beforeById.keys(), ...afterById.keys()])];
  const rows = ids
    .map((id) => {
      const person = peopleBySerial.get(id);
      const before = beforeById.get(id) || emptyCounts();
      const after = afterById.get(id) || emptyCounts();
      return {
        personId: id,
        name: person?.full_name || `#${id}`,
        group: person?.sign || "",
        before,
        after,
        delta: after.total - before.total,
      };
    })
    .sort((a, b) => b.after.total - a.after.total || a.name.localeCompare(b.name, "he"));

  // For every shift that changed hands: its type, who had it, who got it, and
  // how far it sits from the nearest other shift of each of them — before (the
  // previous holder's calendar) and after (the new holder's), each with that
  // neighbour's own type. That is what says whether a pick landed on top of
  // someone else's shifts or comfortably between them.
  const typeOf = (key) => categorizeDay(key, holidayByDate);
  const calendars = (entries) => {
    const map = new Map();
    entries.forEach(({ ownerId, date }) => {
      const id = Number(ownerId);
      const key = dayKey(date);
      if (!Number.isFinite(id) || !key) return;
      if (!map.has(id)) map.set(id, []);
      map.get(id).push(key);
    });
    return map;
  };
  const beforeCalendars = calendars(
    (shifts || []).map((shift) => ({
      ownerId: shift.original_user_id,
      date: shift.start_date,
    })),
  );
  const afterCalendars = calendars(
    (shifts || [])
      .filter((shift) => !orphanIds.has(shift.id))
      .map((shift) => ({
        ownerId:
          ownerRemap.get(Number(shift.original_user_id)) ?? shift.original_user_id,
        date: shift.start_date,
      }))
      .concat(
        assignments.map((entry) => ({ ownerId: entry.personId, date: entry.date })),
      ),
  );
  const nearest = (dates, date) => {
    let best = null;
    (dates || []).forEach((other) => {
      if (other === date) return;
      const gap = Math.abs(
        differenceInCalendarDays(
          new Date(`${other}T00:00:00`),
          new Date(`${date}T00:00:00`),
        ),
      );
      if (!best || gap < best.gap) best = { gap, date: other };
    });
    return best ? { ...best, type: typeOf(best.date) } : null;
  };
  const previousOwnerByDate = new Map(
    inRangeShifts.map((shift) => [
      dayKey(shift.start_date),
      Number(shift.original_user_id),
    ]),
  );
  const picks = assignments
    .map((entry) => {
      const date = dayKey(entry.date);
      const fromId = previousOwnerByDate.has(date)
        ? previousOwnerByDate.get(date)
        : null;
      const toId = Number(entry.personId);
      const from = fromId == null ? null : peopleBySerial.get(fromId);
      return {
        date,
        type: typeOf(date),
        fromId,
        fromName: from?.full_name || (fromId == null ? "" : `#${fromId}`),
        fromGroup: from?.sign || "",
        toId,
        toName: peopleBySerial.get(toId)?.full_name || `#${toId}`,
        before: fromId == null ? null : nearest(beforeCalendars.get(fromId), date),
        after: nearest(afterCalendars.get(toId), date),
      };
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  // Shifts that stay without an active owner because nobody was free: measured
  // on the result, never assumed.
  const staffedDates = new Set(assignments.map((entry) => dayKey(entry.date)));
  const orphansAfter = orphanShifts.filter(
    (shift) => !staffedDates.has(dayKey(shift.start_date)),
  ).length;

  return {
    startDate,
    endDate,
    assignments,
    skipped: distribution.skipped || [],
    rows,
    onlyOrphans,
    orphanShifts: orphanShifts.map((shift) => ({
      id: shift.id,
      date: dayKey(shift.start_date),
      ownerId: Number(shift.original_user_id),
    })),
    picks,
    keptCount: keptShifts.length,
    orphansAfter,
    poolSize: reps.length,
    holidayDays: holidayByDate.size,
    constraintDays: [...rawProtected.values()].reduce(
      (total, dates) => total + dates.size,
      0,
    ),
    overwrite: onlyOrphans ? orphanShifts.length > 0 : overwrite,
    replaceShiftIds: (onlyOrphans ? orphanShifts : inRangeShifts).map(
      (shift) => shift.id,
    ),
    seed,
    search: distribution.search || null,
    computedAt: new Date().toISOString(),
  };
}