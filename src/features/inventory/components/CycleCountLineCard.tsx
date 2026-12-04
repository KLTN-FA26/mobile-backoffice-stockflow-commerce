import { View } from "react-native";

import { CYCLE_COUNT_LABELS as L } from "@/constants/cycle-count";
import { CYCLE_COUNT_MOBILE_LABELS as CM } from "@/constants/mobile/inventory";

import { Card, StatusDot } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { lineState, lineVariance } from "../cycle-count-selectors";

import type { CycleCountLine } from "../cycle-count-types";

const VARIANCE = { shortage: L.shortage, surplus: L.surplus, none: L.noVariance } as const;

/**
 * One line = one LPN carton (web `cycle-count-line-columns` → card, N2; docs 20 §4.2 a2): location, LPN, SKU and lot, the
 * count result, the books and variance only when the BE sent them (BR-07), the variance adjustments, and "Không thấy"
 * for a carton that cannot be scanned. No quantity field — a carton is there or not (BR-14).
 */
export function CycleCountLineCard({
  line,
  canCount,
  busy,
  onMissing,
}: {
  line: CycleCountLine;
  canCount: boolean;
  busy: boolean;
  onMissing: (line: CycleCountLine) => void;
}) {
  const state = lineState(line);
  const variance = lineVariance(line);
  const name = line.lpn ?? line.locationCode;
  return (
    <Card className="gap-[4px] p-[16px]">
      <View className="flex-row items-start justify-between gap-[8px]">
        <Text weight="semibold" mono className="min-w-0 flex-1">
          {line.lpn ?? L.missing}
        </Text>
        <Text variant="meta" weight="semibold" tone={state === "missing" ? "danger" : "secondary"}>
          {L.lineState[state]}
        </Text>
      </View>
      <Text variant="meta" tone="secondary">
        {[
          `${L.location}: ${line.locationCode}`,
          line.sku,
          line.lotNumber ? `${L.lot} ${line.lotNumber}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      </Text>
      {line.countedByName || line.recountRequired ? (
        <Text variant="meta" tone="tertiary">
          {[
            line.countedByName ? L.countedBy(line.countedByName) : null,
            line.recountRequired ? L.recountRequired : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      ) : null}
      {line.booked != null ? (
        <Text variant="meta" tone="secondary">
          {`${L.booked}: ${line.booked ? L.bookedYes : L.bookedNo}${variance ? ` · ${L.variance}: ${VARIANCE[variance]}` : ""}`}
        </Text>
      ) : null}
      {(line.adjustments ?? []).map((adjustment) => (
        <View key={adjustment.id} className="flex-row items-center gap-[8px]">
          <Text variant="meta" mono>
            {`${L.adjustment}: ${adjustment.number}`}
          </Text>
          <StatusDot domain="stock" status={adjustment.status} />
        </View>
      ))}
      {canCount && line.found !== false ? (
        <View className="flex-row justify-end pt-[4px]">
          <Button
            size="sm"
            variant="secondary"
            label={L.markMissing}
            accessibilityLabel={CM.markMissingFor(name)}
            disabled={busy}
            onPress={() => onMissing(line)}
          />
        </View>
      ) : null}
    </Card>
  );
}
