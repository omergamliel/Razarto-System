import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { findGroupCoverageAlerts } from "@/lib/groupCoverageAlerts";
import { todayKey } from "@/lib/utils";

/**
 * Groups that still have future shifts but no active member — the red signal on
 * the settings icon. Reads the same cached queries the calendar already uses
 * (shifts / coverages / people / groups), so mounting it costs no extra fetch.
 */
export function useGroupCoverageAlerts(enabled = true) {
  const { data: shifts = [] } = useQuery({
    queryKey: ["shifts"],
    queryFn: () => base44.entities.Shift.list(),
    enabled,
  });
  const { data: coverages = [] } = useQuery({
    queryKey: ["coverages"],
    queryFn: () => base44.entities.ShiftCoverage.list(),
    enabled,
  });
  const { data: people = [] } = useQuery({
    queryKey: ["all-users"],
    queryFn: () => base44.entities.AuthorizedPerson.list(),
    enabled,
  });
  const { data: shiftGroups = [] } = useQuery({
    queryKey: ["shift-groups"],
    queryFn: () => base44.entities.ShiftGroup.list(),
    enabled,
  });

  return useMemo(() => {
    if (!enabled) return [];
    const ownerByShift = new Map(
      coverages
        .filter((coverage) => coverage.type === "assignment")
        .map((coverage) => [coverage.shift_id, Number(coverage.covering_user_id)]),
    );
    return findGroupCoverageAlerts({
      shifts: shifts.map((shift) => ({
        ...shift,
        original_user_id: ownerByShift.get(shift.id),
      })),
      people,
      shiftGroups,
      today: todayKey(),
    });
  }, [enabled, shifts, coverages, people, shiftGroups]);
}