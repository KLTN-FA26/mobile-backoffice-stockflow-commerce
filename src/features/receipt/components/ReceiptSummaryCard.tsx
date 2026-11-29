import { View } from "react-native";

import { UI_LABELS } from "@/constants";

import { formatDate, formatDateTime } from "@/lib/format/date";

import { StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import type { GoodsReceipt } from "../types";

const F = UI_LABELS.receipt.field;

function Pair({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <View className="w-1/2 gap-[2px] pb-[12px] pr-[8px]">
      <Text variant="meta" tone="inverse" className="opacity-75">
        {label}
      </Text>
      <Text weight="semibold" tone="inverse">
        {value}
      </Text>
    </View>
  );
}

/**
 * The receipt at a glance — the screen's one blue block (`ui-style.md`): type and status, production
 * order, producer, warehouse, delivery note and the received / confirmed marks. The status sits on a
 * white chip so its colour keeps its contrast.
 */
export function ReceiptSummaryCard({ receipt }: { receipt: GoodsReceipt }) {
  return (
    <View className="gap-[16px] rounded-xl bg-brand p-[20px]">
      <View className="flex-row items-center justify-between gap-[12px]">
        <Text variant="meta" weight="medium" tone="inverse" className="opacity-75">
          {UI_LABELS.receipt.receiptType[receipt.receiptType]}
        </Text>
        <View className="rounded-full bg-bg-surface px-[10px] py-[4px]">
          <StatusDot domain="receipt" status={receipt.status} />
        </View>
      </View>
      <View className="flex-row flex-wrap">
        <Pair label={F.productionOrder} value={receipt.productionOrderCode} />
        <Pair label={F.producer} value={receipt.producerName} />
        <Pair label={F.warehouse} value={receipt.warehouseName ?? receipt.warehouseCode} />
        <Pair label={F.deliveryNote} value={receipt.deliveryNote} />
        <Pair label={F.receivedAt} value={formatDate(receipt.receivedAt)} />
        <Pair label={F.receivedBy} value={receipt.receivedByName} />
        <Pair
          label={F.confirmedAt}
          value={receipt.confirmedAt ? formatDateTime(receipt.confirmedAt) : null}
        />
        <Pair label={F.note} value={receipt.note} />
      </View>
    </View>
  );
}
