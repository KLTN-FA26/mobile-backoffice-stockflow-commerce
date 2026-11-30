import { View } from "react-native";

import { UI_LABELS } from "@/constants";

import { Card, StatusDot } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { cartonActions, cartonLabelHeld } from "../carton-check-lifecycle";
import { sortedCartons } from "../carton-check-selectors";

import type { CartonCheckAccess } from "../carton-check-lifecycle";
import type { Carton, CartonCheckSession } from "../carton-check-types";

const C = UI_LABELS.cartonCheck;
const K = C.cartons;

export type CartonCardListProps = {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  labeling: boolean;
  onLabel: (carton: Carton) => void;
  onRemove: (carton: Carton) => void;
};

/**
 * The order's cartons (web `CartonsTable` → cards, N2): To check → Checked → Labeled, with "Dán nhãn" and "Loại thùng"
 * where `cartonActions` allows them. Printing / reprinting labels is the web's (D4).
 */
export function CartonCardList({
  session,
  access,
  labeling,
  onLabel,
  onRemove,
}: CartonCardListProps) {
  const cartons = sortedCartons(session);
  return (
    <View className="gap-[8px]">
      <Text weight="semibold" className="pt-[12px]">
        {K.title}
      </Text>
      {cartons.length === 0 ? (
        <Text variant="meta" tone="tertiary">
          {K.empty}
        </Text>
      ) : (
        cartons.map((carton) => {
          // UI-only — Backend phải re-check (docs 08: packing:UPDATE, starter or manager, carton status)
          const actions = cartonActions(carton, session, access);
          // WF4-K2: on a held order the label stays visible, locked with the reason (web CartonRowActions)
          const labelHeld = cartonLabelHeld(carton, session, access);
          return (
            <Card key={carton.lpn} className="gap-[8px] p-[16px]">
              <View className="flex-row items-center justify-between gap-[8px]">
                <Text weight="semibold" mono>{`${carton.packageNo} · ${carton.lpn}`}</Text>
                <StatusDot domain="pack" status={carton.status} />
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
              {carton.removalNote ? (
                <Text variant="meta" tone="tertiary">
                  {K.removalNote(carton.removalNote)}
                </Text>
              ) : null}
              {actions.label || labelHeld || actions.remove ? (
                <View className="flex-row gap-[8px]">
                  {actions.label || labelHeld ? (
                    <Button
                      size="sm"
                      label={C.action.label}
                      accessibilityLabel={`${C.action.label} ${carton.lpn}`}
                      disabled={labeling || labelHeld}
                      onPress={() => onLabel(carton)}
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
        })
      )}
    </View>
  );
}
