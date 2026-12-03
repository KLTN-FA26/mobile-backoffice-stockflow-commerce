import { useState } from "react";
import { View } from "react-native";

import { PICK_LINE_LABELS as L, PICK_LINE_LIMITS } from "@/constants";
import { PICK_SCAN_LABELS } from "@/constants/mobile";

import { MapLinkButton } from "@/components/mobile/MapLinkButton";
import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card, InfoRow } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { ShortPickPanel } from "./ShortPickPanel";
import { usePickConfirm } from "./use-pick-confirm";

import type { PickLine } from "../types";

const danger = (message: string | undefined) =>
  message ? { tone: "danger" as const, message } : null;

export type PickLineConfirmCardProps = {
  taskId: string;
  /** The task's warehouse, for "Xem trên bản đồ". */
  warehouseId?: string | null;
  line: PickLine;
  canReportShort: boolean;
  onConfirmed: (line: PickLine) => void;
  onReported: () => void;
  /** Back to the continuous scan input (the worker picked this line by hand). */
  onBack?: () => void;
};

/**
 * The line being worked on (station; web `PickLineConfirmCard`): where to go and which carton, then step 1 the location,
 * step 2 the LPN. Rebuilt per line (`key`), so its form and idempotency key belong to that line.
 */
export function PickLineConfirmCard({
  taskId,
  warehouseId,
  line,
  canReportShort,
  onConfirmed,
  onReported,
  onBack,
}: PickLineConfirmCardProps) {
  const pick = usePickConfirm(taskId, line, onConfirmed);
  const [short, setShort] = useState(false);

  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{L.confirmTitle(line.sequenceNo)}</Text>
      {onBack ? (
        <Button variant="ghost" label={PICK_SCAN_LABELS.backToScan} onPress={onBack} />
      ) : null}
      <InfoRow label={L.targetLocation} value={line.locationCode} mono />
      <View className="flex-row">
        <MapLinkButton locationCode={line.locationCode} warehouseId={warehouseId} />
      </View>
      <InfoRow label={L.targetLpn} value={line.lpn ?? "—"} mono />
      <Text variant="meta" tone="secondary">
        {[line.sku, line.lotNumber ? L.lot(line.lotNumber) : null].filter(Boolean).join(" · ")}
      </Text>
      {!line.lpn ? (
        <Text variant="meta" tone="warning">
          {L.noLpn}
        </Text>
      ) : null}
      {pick.banner ? (
        <View accessible accessibilityRole="alert" className="rounded-md bg-danger/10 p-[12px]">
          <Text variant="meta" tone="danger">
            {pick.banner}
          </Text>
        </View>
      ) : null}
      <ScanField
        label={L.scanLocation}
        placeholder={L.scanLocationPlaceholder}
        hint={L.scanLocationHint(line.locationCode)}
        maxLength={PICK_LINE_LIMITS.codeMax}
        disabled={!!pick.location}
        onSubmit={pick.scanLocation}
        feedback={
          pick.location
            ? { tone: "positive", message: L.locationOk(pick.location) }
            : danger(pick.errors.locationCode)
        }
      />
      {pick.location ? (
        <Button variant="ghost" label={L.rescanLocation} onPress={pick.rescan} />
      ) : null}
      <ScanField
        label={L.scanLpn}
        placeholder={L.scanLpnPlaceholder}
        hint={pick.location ? L.lpnHint : L.scanLpnWaiting}
        maxLength={PICK_LINE_LIMITS.lpnMax}
        disabled={!pick.location}
        pending={pick.pending}
        onSubmit={pick.scanLpn}
        feedback={danger(pick.errors.lpn)}
      />
      {pick.errors.lpn ? (
        <View accessible accessibilityRole="alert">
          <Text variant="meta" tone="danger">
            {pick.errors.lpn}
          </Text>
        </View>
      ) : null}
      {canReportShort ? (
        short ? (
          <ShortPickPanel
            key={line.stagedLocationCode ?? line.locationCode}
            taskId={taskId}
            line={line}
            onReported={onReported}
            onDone={() => setShort(false)}
          />
        ) : (
          <Button variant="secondary" label={L.shortAction} onPress={() => setShort(true)} />
        )
      ) : null}
    </Card>
  );
}
