import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { RECEIPT_MOBILE_LABELS as L } from "@/constants/mobile";

import { formatDate, formatDateTime } from "@/lib/format/date";

import { StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import type { GoodsReceipt } from "../types";

const F = UI_LABELS.receipt.field;

function Pair({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <View className="w-1/2 gap-[2px] pb-[12px] pr-[8px]">
      <Text variant="small" tone="inverse" className="opacity-70">
        {label}
      </Text>
      <Text variant="meta" weight="medium" tone="inverse">
        {value}
      </Text>
    </View>
  );
}

/**
 * The receipt at a glance — the screen's one blue block (`ui-style.md`), in three tiers (owner,
 * 2026-11-30: the old block gave eight facts one weight): type and status; the production order and
 * producer with the cartons received large; then the quieter facts. The status sits on a white chip
 * so its colour keeps its contrast.
 */
export function ReceiptSummaryCard({ receipt }: { receipt: GoodsReceipt }) {
  const cartons = receipt.lines.reduce((sum, line) => sum + line.packages.length, 0);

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
      <View className="flex-row items-end justify-between gap-[12px]">
        <View className="min-w-0 flex-1 gap-[2px]">
          {receipt.productionOrderCode ? (
            <Text mono weight="semibold" tone="inverse" className="text-[17px] leading-[24px]">
              {receipt.productionOrderCode}
            </Text>
          ) : null}
          {receipt.producerName ? (
            <Text variant="meta" tone="inverse" className="opacity-85">
              {receipt.producerName}
            </Text>
          ) : null}
        </View>
        {cartons > 0 ? (
          <View className="items-end">
            <Text
              variant="display"
              weight="bold"
              tone="inverse"
              numeric
              className="text-[26px] leading-[30px]"
            >
              {L.cartonsReceived(cartons)}
            </Text>
            <Text variant="small" tone="inverse" className="opacity-70">
              {L.cartonsReceivedCaption}
            </Text>
          </View>
        ) : null}
      </View>
      <View className="h-px bg-bg-surface/25" />
      <View className="-mb-[12px] flex-row flex-wrap">
        <Pair label={F.warehouse} value={receipt.warehouseName ?? receipt.warehouseCode} />
        <Pair label={F.receivedAt} value={formatDate(receipt.receivedAt)} />
        <Pair label={F.receivedBy} value={receipt.receivedByName} />
        <Pair
          label={F.confirmedAt}
          value={receipt.confirmedAt ? formatDateTime(receipt.confirmedAt) : null}
        />
        <Pair label={F.deliveryNote} value={receipt.deliveryNote} />
        <Pair label={F.note} value={receipt.note} />
      </View>
    </View>
  );
}
