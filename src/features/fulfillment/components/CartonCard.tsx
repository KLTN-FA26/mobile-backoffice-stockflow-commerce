import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { CARTON_PRINT_LABELS as P } from "@/constants/mobile";

import { Card, StatusDot } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { cartonActions } from "../carton-check-lifecycle";
import { cartonPhase } from "../carton-check-selectors";

import type { CartonCheckAccess } from "../carton-check-lifecycle";
import type { Carton, CartonCheckSession } from "../carton-check-types";

const C = UI_LABELS.cartonCheck;
const K = C.cartons;

/** The carton's own words (SPEC 04/12 §6.1): not checked yet, checked, or its label to be printed (again) on the web. */
export function cartonStateText(carton: Carton): string | null {
  const phase = cartonPhase(carton);
  return phase ? P.phase[phase] : null;
}

export type CartonCardProps = {
  carton: Carton;
  session: CartonCheckSession;
  access: CartonCheckAccess;
  onRemove: (carton: Carton) => void;
};

/** One carton of the order: state, label code ("Cần in lại nhãn" until its label is printed on the web) and "Loại thùng". */
export function CartonCard({ carton, session, access, onRemove }: CartonCardProps) {
  // UI-only — Backend phải re-check (docs 08: packing:UPDATE, starter or manager, carton status)
  const actions = cartonActions(carton, session, access);
  const state = cartonStateText(carton);
  return (
    <Card className="gap-[8px] p-[16px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text weight="semibold" mono>{`${carton.packageNo} · ${carton.lpn}`}</Text>
        {/* SPEC 04/12 §6.1: Chưa kiểm / Đã kiểm / Cần in lại nhãn — nobody scans, so no "Đã quét" */}
        {state ? (
          <Text
            variant="meta"
            weight="semibold"
            tone={carton.needsReprint ? "warning" : "secondary"}
            className="flex-shrink"
          >
            {state}
          </Text>
        ) : (
          <StatusDot domain="pack" status={carton.status} />
        )}
      </View>
      <Text variant="meta" tone="secondary">
        {[
          carton.sku,
          carton.lotNumber ? K.lotLine(carton.lotNumber) : null,
          `${K.colQty}: ${carton.quantity}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </Text>
      {carton.labelBarcode ? (
        <Text variant="meta" tone="tertiary" mono>
          {P.labelBarcode(carton.labelBarcode)}
        </Text>
      ) : null}
      {carton.removalNote ? (
        <Text variant="meta" tone="tertiary">
          {K.removalNote(carton.removalNote)}
        </Text>
      ) : null}
      {actions.remove ? (
        <View className="flex-row gap-[8px]">
          <Button
            size="sm"
            variant="danger"
            label={C.action.remove}
            accessibilityLabel={`${C.action.remove} ${carton.lpn}`}
            onPress={() => onRemove(carton)}
          />
        </View>
      ) : null}
    </Card>
  );
}
