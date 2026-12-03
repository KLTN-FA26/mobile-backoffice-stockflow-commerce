import { View } from "react-native";

import { PICK_LINE_LIMITS } from "@/constants";
import { PICK_SCAN_LABELS as L } from "@/constants/mobile";

import { MapLinkButton } from "@/components/mobile/MapLinkButton";
import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import type { PickScan } from "./use-pick-scan";

export type PickScanCardProps = {
  pick: PickScan;
  /** The task's warehouse, for "Xem trên bản đồ". */
  warehouseId?: string | null;
};

/**
 * The picking station's one scan input (PICK-LPN-0303, docs 07 §4.2 step 5): scan the LPN of any carton of the task, in
 * any order; the camera stays open for the whole session. Shows only the bin to walk to next, a suggestion. Backend
 * phải re-check (every line is confirmed by the BE, PICK_LOCATION_MISMATCH / PICK_ITEM_MISMATCH).
 */
export function PickScanCard({ pick, warehouseId }: PickScanCardProps) {
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{L.title}</Text>
      {pick.next ? (
        <>
          <Text tone="secondary">{L.next(pick.next)}</Text>
          <View className="flex-row">
            <MapLinkButton locationCode={pick.next} warehouseId={warehouseId} />
          </View>
        </>
      ) : null}
      <ScanField
        label={L.field.label}
        placeholder={L.field.placeholder}
        hint={L.field.hint}
        maxLength={PICK_LINE_LIMITS.lpnMax}
        cameraMode="continuous"
        pending={pick.pending}
        onSubmit={pick.scan}
        feedback={pick.feedback}
      />
    </Card>
  );
}
