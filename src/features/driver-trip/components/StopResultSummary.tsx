import { View } from "react-native";

import { DELIVERY_LABELS as L } from "@/constants/mobile";

import { formatDate } from "@/lib/format";

import { Text } from "@/components/ui";

import { stopCountsLine } from "../delivery-selectors";

import type { DriverStop } from "../types";
import type { TextTone } from "@/components/ui";

const TONE: Record<string, TextTone> = {
  DELIVERED: "positive",
  DELIVERED_WITH_EXCEPTIONS: "warning",
  FAILED: "danger",
};

/**
 * The result a stop already has (BR-50: one record per shipment, the driver does not record it again): what was recorded, the
 * delivery date, and the carton counts when the backend sends them. A result the app does not know shows only the shipment status.
 */
export function StopResultSummary({ stop, withNote = false }: { stop: DriverStop; withNote?: boolean }) {
  const result = stop.result;
  if (result == null) return null;
  const counts = stopCountsLine(stop);
  return (
    <View className="gap-[4px]">
      {result === "UNKNOWN" ? null : (
        <Text weight="semibold" tone={TONE[result]}>
          {L.recorded[result]}
        </Text>
      )}
      {stop.deliveredOn ? (
        <Text variant="meta" tone="secondary">
          {L.recordedOn(formatDate(stop.deliveredOn))}
        </Text>
      ) : null}
      {counts ? (
        <Text variant="meta" mono>
          {counts}
        </Text>
      ) : null}
      {withNote ? (
        <Text variant="meta" tone="tertiary">
          {L.readOnly}
        </Text>
      ) : null}
    </View>
  );
}
