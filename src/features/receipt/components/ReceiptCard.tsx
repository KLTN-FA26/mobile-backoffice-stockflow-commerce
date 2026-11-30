import { UI_LABELS } from "@/constants";

import { formatDate } from "@/lib/format/date";

import { RecordCard, StatusDot } from "@/components/shared";

import type { GoodsReceiptRow } from "../types";

export type ReceiptCardProps = {
  receipt: GoodsReceiptRow;
  onPress: () => void;
};

/** A receipt in the list: number and status, production order and delivery note, received date and type. */
export function ReceiptCard({ receipt, onPress }: ReceiptCardProps) {
  const related = [receipt.productionOrderCode, receipt.deliveryNote].filter(Boolean).join(" · ");

  return (
    <RecordCard
      title={receipt.number}
      titleMono
      status={<StatusDot domain="receipt" status={receipt.status} />}
      subtitle={related || undefined}
      meta={`${UI_LABELS.receipt.field.receivedAt}: ${formatDate(receipt.receivedAt)}`}
      metaRight={UI_LABELS.receipt.receiptType[receipt.receiptType]}
      onPress={onPress}
      accessibilityLabel={receipt.number}
    />
  );
}
