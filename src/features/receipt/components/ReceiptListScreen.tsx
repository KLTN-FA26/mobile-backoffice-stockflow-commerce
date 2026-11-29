import { router, useCanGoBack } from "expo-router";
import { ArrowUpDown } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

import { RECEIPT_COUNT_LABELS, UI_LABELS } from "@/constants";
import { MOBILE_ROUTES, RECEIPT_MOBILE_LABELS as L } from "@/constants/mobile";

import { useListScreenQuery } from "@/hooks/use-list-screen-query";
import { usePermissionChecker } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { ListScreen, SelectSheet } from "@/components/shared";
import { IconButton } from "@/components/ui";

import { productionReceiptCreateGate } from "../lifecycle";
import { useGoodsReceipts } from "../queries";
import { productionOrderCodeOf } from "../selectors";

import { ReceiptCard } from "./ReceiptCard";
import { ReceiptFilterSheet } from "./ReceiptFilterSheet";
import { ReceiptListHeader } from "./ReceiptListHeader";
import { useReceiptListParams } from "./use-receipt-list-params";

import type { GoodsReceiptRow } from "../types";

const receiptId = (receipt: GoodsReceiptRow) => receipt.id;

/** BE SortWhitelist: receivedAt / receiptNumber / status (web `SERVER_SORT_FIELDS`); empty = BE default. */
const SORT_OPTIONS = [
  { value: "receivedAt,desc", label: L.sort.receivedDesc },
  { value: "receivedAt,asc", label: L.sort.receivedAsc },
  { value: "receiptNumber,asc", label: L.sort.numberAsc },
  { value: "status,asc", label: L.sort.statusAsc },
];

/** `inbound/receipts` — goods receipts as cards (spec §5.1, web `ReceiptList`). */
export function ReceiptListScreen() {
  const list = useReceiptListParams();
  const query = useGoodsReceipts(list.query);
  const screen = useListScreenQuery(query, receiptId);
  const can = usePermissionChecker();
  const canGoBack = useCanGoBack();
  // Backend phải re-check (BR-01, BR-15 docs 03 §6): needs goods-receipts:CREATE and production-orders:READ.
  const createGate = productionReceiptCreateGate(can);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);

  const productionOrder = list.params.productionOrder;
  const total = query.totalElements;

  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader
        title={UI_LABELS.receipt.pageTitle}
        zone="inbound"
        onBack={canGoBack ? () => router.back() : undefined}
        right={
          <IconButton
            icon={ArrowUpDown}
            iconColor="header-ink"
            accessibilityLabel={L.sort.title}
            onPress={() => setSortOpen(true)}
            className="-mr-[12px]"
          />
        }
      />
      <ListScreen<GoodsReceiptRow>
        {...screen}
        header={
          <ReceiptListHeader
            list={list}
            productionOrderLabel={
              productionOrderCodeOf(screen.items, productionOrder) ?? productionOrder
            }
            onOpenFilters={() => setFiltersOpen(true)}
            createLockedReason={createGate?.disabledReason}
          />
        }
        caption={
          total === null
            ? undefined
            : `${UI_LABELS.common.showing} ${screen.items.length} / ${total}`
        }
        renderItem={(receipt) => (
          <ReceiptCard
            receipt={receipt}
            onPress={() => router.navigate(MOBILE_ROUTES.receipts.detail(receipt.id))}
          />
        )}
        keyExtractor={receiptId}
        hasActiveFilters={list.activeFilterCount > 0 || list.debouncedQ !== ""}
        emptyNoData={{ title: L.emptyTitle, description: L.emptyDescription }}
        onClearFilters={list.reset}
        fab={
          createGate && createGate.disabledReason === undefined
            ? {
                label: RECEIPT_COUNT_LABELS.create.button,
                onPress: () => router.navigate(MOBILE_ROUTES.receipts.create),
              }
            : undefined
        }
      />
      <ReceiptFilterSheet open={filtersOpen} onOpenChange={setFiltersOpen} list={list} />
      <SelectSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        title={L.sort.title}
        options={SORT_OPTIONS}
        value={list.params.sort || null}
        onSelect={(value) => list.setParam("sort", Array.isArray(value) ? "" : value)}
      />
    </View>
  );
}
