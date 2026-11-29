import { View } from "react-native";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";

import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { cartonOpened } from "../lifecycle";

import type { ReturnReceipt, ReturnReceiptCarton } from "../types";

const D = RETURN_RECEIPT_LABELS.detail;

/** Web `CountCell`: an opened carton (WF-05 TH-4 / Q-18) is not stocked; a sealed one is. */
function countText(carton: ReturnReceiptCarton, draft: boolean): string {
  if (!cartonOpened(carton) && (draft || carton.stockEntered !== false))
    return carton.heldForCustomer && !draft ? D.heldForCustomer : D.sealed;
  const stock = draft ? D.willNotStock : carton.stockEntered === false ? D.notStocked : null;
  const counted = D.openedState(carton.countedQuantity ?? 0, carton.quantity);
  return stock ? `${counted} · ${stock}` : counted;
}

export type ReturnCartonListProps = {
  receipt: ReturnReceipt;
  /** Set = draft receipt and the user may change it (web `ReturnCartonTables`). */
  onRemove?: (lpn: string) => void;
  removing: boolean;
};

/** Scanned cartons, one card each (web table → cards, N2); "Gỡ" on a draft, as on web (no confirm). */
export function ReturnCartonList({ receipt, onRemove, removing }: ReturnCartonListProps) {
  const draft = receipt.status === "DRAFT";
  return (
    <View className="gap-[8px]">
      <Text weight="semibold" className="pt-[12px]">
        {D.scanned}
      </Text>
      {receipt.cartons.length === 0 ? (
        <Text variant="meta" tone="tertiary">
          {D.noCartons}
        </Text>
      ) : (
        receipt.cartons.map((carton) => (
          <Card key={carton.lpn} className="flex-row items-center gap-[12px] p-[16px]">
            <View className="min-w-0 flex-1 gap-[2px]">
              <Text weight="semibold" mono>
                {carton.lpn}
              </Text>
              <Text variant="meta" tone="secondary">
                {[carton.sku, carton.lotNumber, `${D.quantity} ${carton.quantity}`]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <Text variant="meta" tone="tertiary">
                {[carton.condition, countText(carton, draft)].filter(Boolean).join(" · ")}
              </Text>
            </View>
            {onRemove ? (
              <Button
                size="sm"
                variant="ghost"
                label={D.remove}
                accessibilityLabel={`${D.remove} ${carton.lpn}`}
                disabled={removing}
                onPress={() => onRemove(carton.lpn)}
              />
            ) : null}
          </Card>
        ))
      )}
    </View>
  );
}
