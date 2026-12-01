import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { MOBILE_LABELS, RECEIPT_MOBILE_LABELS as L } from "@/constants/mobile";

import { FilterChips, SearchField } from "@/components/shared";

import { receiptStatusLabel } from "./ReceiptFilterSheet";

import type { ReceiptListParams } from "./use-receipt-list-params";
import type { FilterChip } from "@/components/shared";

export type ReceiptListHeaderProps = {
  list: ReceiptListParams;
  /** The production order code the rows show for `?productionOrder=<id>`; the id until one loads. */
  productionOrderLabel: string;
  onOpenFilters: () => void;
};

/**
 * Search by receipt number and the active filters as chips. No lock notice for "Lập phiếu nhập" (owner, 2026-11-30):
 * a user who may not create simply has no button.
 */
export function ReceiptListHeader({
  list,
  productionOrderLabel,
  onOpenFilters,
}: ReceiptListHeaderProps) {
  const { status, productionOrder, from, to } = list.params;
  const chips: FilterChip[] = [];
  if (status.length > 0) {
    chips.push({
      key: "status",
      label: status.map(receiptStatusLabel).join(", "),
      onClear: () => list.setParam("status", []),
    });
  }
  if (from || to) {
    chips.push({
      key: "received",
      label: `${UI_LABELS.receipt.field.receivedAt}: ${from || "…"} → ${to || "…"}`,
      onClear: () => list.setParams({ from: "", to: "" }),
    });
  }
  if (productionOrder) {
    chips.push({
      key: "productionOrder",
      label: `${UI_LABELS.receipt.field.productionOrder}: ${productionOrderLabel}`,
      onClear: () => list.setParam("productionOrder", ""),
    });
  }

  return (
    <View className="gap-[8px] px-[16px] pb-[8px] pt-[12px]">
      <SearchField
        value={list.params.q}
        onChangeText={(q) => list.setParam("q", q)}
        placeholder={L.searchPlaceholder}
        accessibilityLabel={`${MOBILE_LABELS.search}: ${L.searchPlaceholder}`}
        onOpenFilters={onOpenFilters}
        activeFilterCount={list.activeFilterCount}
      />
      <FilterChips
        showButton={false}
        chips={chips}
        onOpenFilters={onOpenFilters}
        activeCount={list.activeFilterCount}
      />
    </View>
  );
}
