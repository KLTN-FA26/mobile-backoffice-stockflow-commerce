import { useState } from "react";
import { View } from "react-native";

import { RECEIPT_STATUS, RECEIPT_STATUSES, UI_LABELS } from "@/constants";
import { MOBILE_LABELS, RECEIPT_MOBILE_LABELS as L } from "@/constants/mobile";

import { statusLabelVi } from "@/lib/status-map";

import { DateField, FilterSheet } from "@/components/shared";
import { Checkbox, Text } from "@/components/ui";

import type { ReceiptListParams } from "./use-receipt-list-params";
import type { ReceiptStatus } from "@/constants";

/**
 * The four statuses of docs 03 §5 (web `STATUS_OPTIONS`): `Confirmed` is passed through inside the
 * confirm transaction and `Pending Approval` is a retired code, so filtering by them finds nothing.
 */
export const RECEIPT_FILTER_STATUSES: readonly ReceiptStatus[] = RECEIPT_STATUSES.filter(
  (status) => status !== RECEIPT_STATUS.CONFIRMED && status !== RECEIPT_STATUS.PENDING_APPROVAL,
);

export function receiptStatusLabel(status: string): string {
  return statusLabelVi(status, "receipt") ?? status;
}

export type ReceiptFilterSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  list: ReceiptListParams;
};

/** Status and received-date filters. Edits stay a draft until "Áp dụng". */
export function ReceiptFilterSheet({ open, onOpenChange, list }: ReceiptFilterSheetProps) {
  const [status, setStatus] = useState<string[]>(list.params.status);
  const [from, setFrom] = useState(list.params.from);
  const [to, setTo] = useState(list.params.to);
  const [openedWith, setOpenedWith] = useState(open);
  // Opening again starts from what the route holds, not from an abandoned draft.
  if (open !== openedWith) {
    setOpenedWith(open);
    if (open) {
      setStatus(list.params.status);
      setFrom(list.params.from);
      setTo(list.params.to);
    }
  }

  const toggle = (value: ReceiptStatus, on: boolean) =>
    setStatus((current) => (on ? [...current, value] : current.filter((item) => item !== value)));

  return (
    <FilterSheet
      open={open}
      onOpenChange={onOpenChange}
      title={MOBILE_LABELS.filter}
      onApply={() => list.setParams({ status, from, to })}
      onReset={() => {
        setStatus([]);
        setFrom("");
        setTo("");
      }}
      canReset={status.length > 0 || from !== "" || to !== ""}
    >
      <View className="gap-[8px]">
        <Text variant="meta" weight="medium" tone="secondary">
          {L.statusFilter}
        </Text>
        {RECEIPT_FILTER_STATUSES.map((value) => (
          <Checkbox
            key={value}
            label={receiptStatusLabel(value)}
            checked={status.includes(value)}
            onCheckedChange={(on) => toggle(value, on)}
          />
        ))}
      </View>
      <DateField
        label={L.receivedFrom}
        value={from || null}
        onChange={(v) => setFrom(v ?? "")}
        clearable
      />
      <DateField
        label={L.receivedTo}
        value={to || null}
        onChange={(v) => setTo(v ?? "")}
        clearable
      />
      {from && to && from > to ? (
        <Text variant="meta" tone="warning">
          {UI_LABELS.receipt.dateRangeInvalid}
        </Text>
      ) : null}
    </FilterSheet>
  );
}
