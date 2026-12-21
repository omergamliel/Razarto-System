import { addDays, format } from "date-fns";
import { findGroupCoverageAlerts } from "@/lib/groupCoverageAlerts";
import { todayKey } from "@/lib/utils";

// The read-only demo world behind the "group with future shifts but no active
// member" walkthrough: the real groups/people/shifts are copied into plain
// objects, the busiest group's active member is deactivated ON THE COPY, and the
// real alert check runs on that copy. No entity record is ever created, updated
// or deleted.
//
// Only the ALERT is synthetic — the fix menu itself runs on the real tables, so
// its "before" numbers, its picks and its fairness list are the real ones.

const iso = (date) => format(date, "yyyy-MM-dd");
const rows = (value) =>
  value instanceof Map ? [...value.values()] : value || [];

export function buildGroupAlertDemoWorld({
  shifts = [],
  people = [],
  shiftGroups = [],
  today = todayKey(),
} = {}) {
  const future = (shifts || []).filter(
    (shift) => shift?.start_date && String(shift.start_date).slice(0, 10) >= today,
  );

  // The most convincing world is a real group whose active member still owns
  // future shifts; anything missing falls back to demo values so the walkthrough
  // always runs (even on an empty system).
  const candidates = rows(shiftGroups)
    .filter((group) => group?.symbol && group.serial_id != null)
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
  const symbol = pick?.group?.symbol || "א";
  const member = pick?.member || {
    serial_id: -1,
    full_name: "עובד דמו",
    sign: symbol,
  };

  const demoShifts = pick?.owned.length
    ? pick.owned.slice(0, 4).map((shift, index) => ({
        ...shift,
        id: `demo-shift-${index + 1}`,
        original_user_id: member.serial_id,
      }))
    : [7, 14, 21].map((offset, index) => ({
        id: `demo-shift-${index + 1}`,
        start_date: iso(addDays(new Date(), offset)),
        end_date: iso(addDays(new Date(), offset)),
        original_user_id: member.serial_id,
      }));

  // The group is active with `member` in it before the demo "deactivates" them.
  const worldPeople = (people || [])
    .filter((person) => Number(person.serial_id) !== Number(member.serial_id))
    .map((person) => ({ ...person }));
  worldPeople.push({ ...member, sign: symbol });

  // …and broken after: no active member, no scheduled switch to rescue it.
  const brokenGroups = rows(shiftGroups)
    .filter((group) => group.symbol !== symbol)
    .map((group) => ({ ...group }));
  brokenGroups.push({
    ...(pick?.group || { symbol }),
    symbol,
    active: false,
    serial_id: null,
    scheduled_switch_date: null,
    scheduled_switch_serial_id: null,
    scheduled_switch_deactivate: false,
  });

  const alerts = findGroupCoverageAlerts({
    shifts: demoShifts,
    people: worldPeople,
    shiftGroups: brokenGroups,
    today,
  });

  return { symbol, member, alerts, shifts: demoShifts, people: worldPeople };
}