import { Package } from "lucide-react-native";
import { View } from "react-native";

import { UI_LABELS } from "@/constants";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { CartonLabelsButton } from "./CartonLabelsButton";

import type { ReceiptLineDto } from "../types";

const F = UI_LABELS.receipt.field;
const C = UI_LABELS.receipt.lineColumn;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[30%] gap-[2px]">
      <Text variant="meta" tone="tertiary">
        {label}
      </Text>
      <Text weight="semibold" numeric>
        {value}
      </Text>
    </View>
  );
}

/** One receipt line as a card: SKU, cartons and pieces, receiving area, lot, and its LPN cartons. */
export function ReceiptLineCard({ line }: { line: ReceiptLineDto }) {
  const colors = useThemeColors();
  const cartons = line.production?.thisReceiptCartons ?? line.packages.length;
  const ordered = line.production?.orderedCartons;

  return (
    <Card className="gap-[12px] p-[16px]">
      <View className="flex-row items-center gap-[12px]">
        <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-zone-inbound/10">
          <Package size={18} color={colors["zone-inbound"]} />
        </View>
        <Text weight="semibold" mono className="min-w-0 flex-1" numberOfLines={1}>
          {line.sku ?? line.inventoryItemId}
        </Text>
      </View>
      <View className="flex-row flex-wrap gap-x-[16px] gap-y-[8px]">
        <Fact
          label={F.cartons}
          value={ordered === undefined ? `${cartons}` : `${cartons} / ${ordered}`}
        />
        <Fact label={C.quantity} value={`${line.quantity}`} />
        {line.locationCode ? <Fact label={C.location} value={line.locationCode} /> : null}
        {line.lotNumber ? <Fact label={C.lot} value={line.lotNumber} /> : null}
      </View>
      {line.packages.length === 0 ? null : (
        <View className="flex-row flex-wrap gap-[6px]">
          {line.packages.map((pkg) => (
            <View key={pkg.id} className="rounded-sm bg-bg-muted px-[8px] py-[4px]">
              <Text variant="small" mono tone="secondary">
                {pkg.lpn}
              </Text>
            </View>
          ))}
        </View>
      )}
      {line.packages.length === 0 ? null : <CartonLabelsButton receiptLineId={line.id} />}
    </Card>
  );
}
