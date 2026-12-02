import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { CARTON_PAIR_LABELS as P } from "@/constants/mobile";

import { Card, StatusDot } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { cartonActions } from "../carton-check-lifecycle";
import { isVerified } from "../carton-check-selectors";

import type { CartonCheckAccess } from "../carton-check-lifecycle";
import type { Carton, CartonCheckSession } from "../carton-check-types";

const C = UI_LABELS.cartonCheck;
const K = C.cartons;

/** The carton's own words (SPEC-0212 §3): checked off, waiting for the label scan, reprinted, or old-style label. */
export function cartonStateText(carton: Carton): string | null {
  const S = P.cartonStatus;
  if (carton.needsReprint) return S.NEEDS_REPRINT;
  if (carton.status === "To Check") return S.TO_CHECK;
  if (carton.status === "Checked") return S.CHECKED;
  if (carton.status === "Labeled") return isVerified(carton) ? S.VERIFIED : S.REPRINTED;
  return null;
}

export type CartonCardProps = {
  carton: Carton;
  session: CartonCheckSession;
  access: CartonCheckAccess;
  onReprint: (carton: Carton) => void;
  onRemove: (carton: Carton) => void;
};

/** One carton of the order: state, label code, "In lại nhãn" (also when it needs one) and "Loại thùng". */
export function CartonCard({ carton, session, access, onReprint, onRemove }: CartonCardProps) {
  // UI-only — Backend phải re-check (docs 08: packing:UPDATE, starter or manager, carton status)
  const actions = cartonActions(carton, session, access);
  const state = cartonStateText(carton);
  return (
    <Card className="gap-[8px] p-[16px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text weight="semibold" mono>{`${carton.packageNo} · ${carton.lpn}`}</Text>
        {/* SPEC-0212 §3: the carton's state is said in the new words ("Đã kiểm" = LPN + label scanned), not the web's */}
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
      {actions.reprint || actions.remove ? (
        <View className="flex-row gap-[8px]">
          {actions.reprint ? (
            <Button
              size="sm"
              label={P.print.reprint}
              accessibilityLabel={P.print.reprintAria(carton.lpn)}
              onPress={() => onReprint(carton)}
            />
          ) : null}
          {actions.remove ? (
            <Button
              size="sm"
              variant="danger"
              label={C.action.remove}
              accessibilityLabel={`${C.action.remove} ${carton.lpn}`}
              onPress={() => onRemove(carton)}
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}
