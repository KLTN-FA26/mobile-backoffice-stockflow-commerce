import { Lock } from "lucide-react-native";
import { View } from "react-native";

import { RECEIPT_COUNT_LABELS, UI_LABELS } from "@/constants";
import { MOBILE_LABELS, RECEIPT_MOBILE_LABELS as L } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { FilterChips, SearchField } from "@/components/shared";
import { Text } from "@/components/ui";

import { receiptStatusLabel } from "./ReceiptFilterSheet";

import type { ReceiptListParams } from "./use-receipt-list-params";
import type { FilterChip } from "@/components/shared";

export type ReceiptListHeaderProps = {
  list: ReceiptListParams;
  /** The production order code the rows show for `?productionOrder=<id>`; the id until one loads. */
  productionOrderLabel: string;
  onOpenFilters: () => void;
  /** Why "Lập phiếu nhập" is locked for this user (N7: inline, there is no hover on a phone). */
  createLockedReason?: string;
};

/** Search by receipt number, the active filters as chips, and why creating is locked when it is. */
export function ReceiptListHeader({
  list,
  productionOrderLabel,
  onOpenFilters,
  createLockedReason,
}: ReceiptListHeaderProps) {
  const colors = useThemeColors();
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
      {createLockedReason === undefined ? null : (
        <View className="flex-row items-start gap-[8px] rounded-md bg-bg-muted px-[12px] py-[8px]">
          <Lock size={14} color={colors["ink-tertiary"]} />
          <Text variant="meta" tone="secondary" className="flex-1">
            {`${RECEIPT_COUNT_LABELS.create.button}: ${createLockedReason}`}
          </Text>
        </View>
      )}
    </View>
  );
}
