/**
 * Display helpers of the cycle count screens (web `cycle-count-columns.tsx` `triggerLabel`, `CycleCountHeader`'s
 * assignee line) — those live in web component files, so they are not in the manifest.
 */

import {
  CYCLE_COUNT_LABELS as L,
  CYCLE_COUNT_TRIGGER_LABELS,
  CYCLE_COUNT_TRIGGERS,
} from "@/constants/cycle-count";

import type { CycleCountSummary } from "../cycle-count-types";

/** A known trigger's Vietnamese name; an unknown backend code reads as itself. */
export function triggerLabel(trigger: string): string {
  const known = CYCLE_COUNT_TRIGGERS.find((value) => value === trigger);
  return known ? CYCLE_COUNT_TRIGGER_LABELS[known] : trigger;
}

/** Issue #286: the BE sends the assignee's name next to the id — missing name → a generic line, never the id. */
export function assigneeLabel(
  count: Pick<CycleCountSummary, "assignedUserId" | "assignedUserName">,
  userId: string | null | undefined,
): string {
  if (!count.assignedUserId) return L.unassigned;
  if (count.assignedUserId === userId) return L.assignedToYou;
  return count.assignedUserName ?? L.assignedToOther;
}
