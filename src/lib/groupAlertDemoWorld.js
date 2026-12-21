import { addDays, format } from "date-fns";
import { findGroupCoverageAlerts } from "@/lib/groupCoverageAlerts";
import { activeMemberSerialIdOnDate, todayKey } from "@/lib/utils";

// The read-only demo world behind the "group with future shifts but no active
// member" walkthrough: the real groups/people/shifts are copied into plain
// objects, the busiest group's active member is deactivated ON THE COPY, and the
// real alert check runs on that copy. No entity record is ever created, updated
// or deleted.
//
// The same world also feeds the fix menu (DistributionDemoModal) during the
// walkthrough: `fixPeople` / `fixGroups` / `fixShifts` / `fixMembers` are what
// the fair-distribution run gets instead of the live tables, so the before/after
// fairness list always has receivers to spread the orphaned shifts across.

const iso = (date) => format(date, "yyyy-MM-dd");
const rows = (value) =>
  value instanceof Map ? [...value.values()] : value || [];
const ROTATION_ROLES = ["RR", "Manager"];
const SPARE_SYMBOLS = ["א", "מ", "ת", "א׳", "מ׳", "ת׳"];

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

  // ---- The fix menu's world ------------------------------------------------
  // Receivers = the active members of the OTHER groups: the people the fair run
  // may hand the orphaned shifts to.
  const fixGroups = brokenGroups.map((group) => ({ ...group }));
  const fixPeople = worldPeople.map((person) => ({ ...person }));
  const receivers = fixPeople
    .filter((person) => {
      if (!ROTATION_ROLES.includes(person.permissions)) return false;
      const group = fixGroups.find((entry) => entry.symbol === person.sign);
      return (
        group &&
        activeMemberSerialIdOnDate(group, today) === Number(person.serial_id)
      );
    })
    .slice(0, 3);

  // Fewer than two real receivers → top up with demo colleagues, so the fix menu
  // always shows a genuine spread between people.
  const usedSymbols = new Set(fixGroups.map((group) => group.symbol));
  const spareSymbols = SPARE_SYMBOLS.filter((key) => !usedSymbols.has(key));
  for (let index = receivers.length; index < 2; index += 1) {
    const spare = spareSymbols.shift() || `דמו${index + 1}`;
    const person = {
      serial_id: -11 - index,
      full_name: `עובד דמו ${index + 1}`,
      sign: spare,
      permissions: "RR",
    };
    fixPeople.push(person);
    fixGroups.push({ symbol: spare, active: true, serial_id: person.serial_id });
    receivers.push(person);
  }

  const fixShifts = [
    ...demoShifts,
    ...receivers.flatMap((person, index) => {
      const owned = future
        .filter(
          (shift) => Number(shift.original_user_id) === Number(person.serial_id),
        )
        .slice(0, 2);
      if (owned.length) {
        return owned.map((shift, inner) => ({
          ...shift,
          id: `demo-own-${index}-${inner}`,
        }));
      }
      return [4 + index * 2, 11 + index * 2].map((offset, inner) => ({
        id: `demo-own-${index}-${inner}`,
        start_date: iso(addDays(new Date(), offset)),
        end_date: iso(addDays(new Date(), offset)),
        original_user_id: person.serial_id,
      }));
    }),
  ];

  const fixMembers = new Map();
  fixPeople.forEach((person) => {
    if (!person.sign) return;
    if (!fixMembers.has(person.sign)) fixMembers.set(person.sign, []);
    fixMembers.get(person.sign).push(person);
  });

  return {
    symbol,
    member,
    alerts,
    shifts: demoShifts,
    people: worldPeople,
    fixPeople,
    fixGroups,
    fixShifts,
    fixMembers,
  };
}