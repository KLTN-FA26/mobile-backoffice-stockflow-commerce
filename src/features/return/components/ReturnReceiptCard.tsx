import { RETURN_RECEIPT_LABELS as L } from "@/constants/labels-return";
import { RETURN_RECEIPT_STATUS_BY_API } from "@/constants/returns";

import { formatDateTime } from "@/lib/format/date";

import { RecordCard, StatusDot } from "@/components/shared";

import type { ReturnReceiptRow } from "../types";

export type ReturnReceiptCardProps = {
  receipt: ReturnReceiptRow;
  onPress: () => void;
};

/** A return receipt in the list: number and status, source (RMA / returned shipment), cartons, opened at. */
export function ReturnReceiptCard({ receipt, onPress }: ReturnReceiptCardProps) {
  const source = receipt.returnRequestId ? L.source.rmaShort : L.createDialog.sourceShipment;

  return (
    <RecordCard
      title={receipt.number}
      titleMono
      status={<StatusDot domain="receipt" status={RETURN_RECEIPT_STATUS_BY_API[receipt.status]} />}
      subtitle={`${L.columns.source}: ${source}`}
      meta={
        receipt.receivedAt
          ? `${L.columns.receivedAt}: ${formatDateTime(receipt.receivedAt)}`
          : undefined
      }
      metaRight={`${L.columns.cartons}: ${receipt.cartonCount}`}
      onPress={onPress}
      accessibilityLabel={receipt.number}
    />
  );
}
