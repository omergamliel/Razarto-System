import { activeMemberSerialIdOnDate, todayKey } from "@/lib/utils";

// Group coverage alerts: a group that still has shifts in the FUTURE but no
// active member (its active member was deactivated, or a scheduled deactivate
// already fired) — nobody is responsible for those shifts. Pure and free of
// I/O, so the settings badge, the distribution tab and the notification
// scanner all derive the exact same list, and the unit tests can run it on
// demo data (see src/lib/testing/groupAlertDemoTests.js).

const dayKey = (value) => String(value || "").slice(0, 10);

// symbol -> ShiftGroup row, accepting either the raw rows or an existing map.
export function groupsBySymbol(shiftGroups) {
  const map = new Map();
  const rows =
    shiftGroups instanceof Map
      ? [...shiftGroups]
      : (shiftGroups || []).map((group) => [group?.symbol, group]);
  rows.forEach(([symbol, group]) => {
    if (symbol) map.set(String(symbol), group);
  });
  return map;
}

/**
 * @param {Array} shifts  shifts JOINED with their owner (`original_user_id`)
 * @param {Array} people  AuthorizedPerson rows (serial_id, full_name, sign)
 * @param {Array|Map} shiftGroups  ShiftGroup rows (or a symbol → row map)
 * @param {string} today  'yyyy-MM-dd' — the first day that counts as future
 * @returns {Array<{symbol, count, shiftIds, dates, ownerNames, firstDate, lastDate}>}
 */
export function findGroupCoverageAlerts({
  shifts = [],
  people = [],
  shiftGroups = [],
  today = todayKey(),
} = {}) {
  const groups = groupsBySymbol(shiftGroups);
  const from = dayKey(today);
  const signById = new Map();
  const nameById = new Map();
  (people || []).forEach((person) => {
    const id = Number(person?.serial_id);
    if (!Number.isFinite(id)) return;
    signById.set(id, person.sign ? String(person.sign) : "");
    nameById.set(id, person.full_name || `#${id}`);
  });

  const bySymbol = new Map();
  (shifts || []).forEach((shift) => {
    const date = dayKey(shift?.start_date);
    if (!date || date < from) return; // only the future counts
    const ownerId = shift?.original_user_id;
    if (ownerId == null) return;
    const symbol = signById.get(Number(ownerId));
    if (!symbol) return; // nobody to attribute the shift to
    // The group has an active member on that day → nothing to alert about.
    if (activeMemberSerialIdOnDate(groups.get(symbol), date) != null) return;

    if (!bySymbol.has(symbol)) {
      bySymbol.set(symbol, {
        symbol,
        shiftIds: [],
        dates: [],
        owners: new Set(),
        firstDate: date,
        lastDate: date,
      });
    }
    const entry = bySymbol.get(symbol);
    entry.shiftIds.push(shift.id);
    entry.dates.push(date);
    entry.owners.add(Number(ownerId));
    if (date < entry.firstDate) entry.firstDate = date;
    if (date > entry.lastDate) entry.lastDate = date;
  });

  return [...bySymbol.values()]
    .map((entry) => ({
      symbol: entry.symbol,
      count: entry.dates.length,
      shiftIds: entry.shiftIds,
      dates: [...entry.dates].sort(),
      ownerNames: [...entry.owners].map((id) => nameById.get(id) || `#${id}`),
      firstDate: entry.firstDate,
      lastDate: entry.lastDate,
    }))
    .sort((a, b) => b.count - a.count || a.symbol.localeCompare(b.symbol, "he"));
}