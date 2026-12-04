import { View } from "react-native";

import { CYCLE_COUNT_LABELS as L } from "@/constants/cycle-count";
import { CYCLE_COUNT_MOBILE_LABELS as CM } from "@/constants/mobile/inventory";
import { CYCLE_COUNT_PERMISSIONS } from "@/constants/permissions";

import { useAuthStore, usePermissionChecker } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format";

import { Card, InfoRow, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import { countProgress } from "../cycle-count-selectors";

import { assigneeLabel, triggerLabel } from "./cycle-count-format";

import type { CycleCount } from "../cycle-count-types";

/**
 * The sheet at a glance (web `CycleCountHeader`, docs 20 §4.2, §5.2). The note and the books only show when the BE sends
 * them — never rebuilt (BR-07: on a blind count only who may APPROVE sees the books).
 */
export function CycleCountSummary({ count }: { count: CycleCount }) {
  const userId = useAuthStore((state) => state.user?.userId);
  const can = usePermissionChecker();
  const progress = countProgress(count.lines);
  // UI-only — Backend phải re-check (BR-07: the BE leaves the books out for a counter)
  const booksHidden = count.blind && !can(CYCLE_COUNT_PERMISSIONS.approve);
  const facts: readonly (readonly [string, string | null | undefined])[] = [
    [L.trigger, triggerLabel(count.triggerType)],
    [L.warehouse, count.warehouseName ?? count.warehouseCode],
    [L.plannedDate, count.plannedDate ? formatDate(count.plannedDate) : null],
    [L.progress, `${progress.counted}/${progress.total}`],
    [L.blind, count.blind ? L.blindBadge : null],
    [L.counter, assigneeLabel(count, userId)],
    [L.startedAt, count.startedAt ? formatDateTime(count.startedAt) : null],
    [L.completedAt, count.completedAt ? formatDateTime(count.completedAt) : null],
    [L.note, count.note],
  ];
  return (
    <Card className="gap-[4px] p-[16px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text weight="semibold" mono>
          {count.countNumber}
        </Text>
        <StatusDot domain="stock" status={count.status} />
      </View>
      {booksHidden ? (
        <Text variant="meta" tone="secondary">
          {CM.blindHint}
        </Text>
      ) : null}
      {facts.map(([label, value]) => (
        <InfoRow key={label} label={label} value={value ?? L.missing} />
      ))}
    </Card>
  );
}
