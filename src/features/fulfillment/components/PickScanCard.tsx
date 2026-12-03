import { View } from "react-native";

import { PICK_LINE_LIMITS } from "@/constants";
import { PICK_SCAN_LABELS as L } from "@/constants/mobile";

import { MapLinkButton } from "@/components/mobile/MapLinkButton";
import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card, InfoRow } from "@/components/shared";
import { Text } from "@/components/ui";

import type { PickScan } from "./use-pick-scan";

export type PickScanCardProps = {
  pick: PickScan;
  /** The task's warehouse, for "Xem trên bản đồ". */
  warehouseId?: string | null;
};

/**
 * The picking station's one scan input (PICK-FAST-0303, docs 07 §4.2 step 5): scan a bin once, then every carton of that
 * bin in any order; the camera stays open for the whole session. Shows the bin in hand, how many cartons it still has,
 * and the bin to go to next. Backend phải re-check (every line is confirmed by the BE, PICK_LOCATION_MISMATCH / PICK_ITEM_MISMATCH).
 */
export function PickScanCard({ pick, warehouseId }: PickScanCardProps) {
  const target = pick.bin ?? pick.next;
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{L.title}</Text>
      <InfoRow label={L.currentBin} value={pick.bin ?? L.noBin} mono={!!pick.bin} />
      {pick.bin ? (
        <Text variant="meta" tone="secondary">
          {L.binLeft(pick.remaining)}
        </Text>
      ) : pick.next ? (
        <Text tone="secondary">{L.next(pick.next)}</Text>
      ) : null}
      {target ? (
        <View className="flex-row">
          <MapLinkButton locationCode={target} warehouseId={warehouseId} />
        </View>
      ) : null}
      <ScanField
        label={L.field.label}
        placeholder={L.field.placeholder}
        hint={L.field.hint}
        maxLength={PICK_LINE_LIMITS.codeMax}
        cameraMode="continuous"
        pending={pick.pending}
        onSubmit={pick.scan}
        feedback={pick.feedback}
      />
    </Card>
  );
}
