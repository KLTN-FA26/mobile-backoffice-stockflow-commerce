import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import { GOODS_RECEIPT_PERMISSIONS, UI_LABELS } from "@/constants";
import { RETURN_RECEIPT_LABELS as L } from "@/constants/labels-return";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { useListParams } from "@/hooks/use-list-params";
import { useListScreenQuery } from "@/hooks/use-list-screen-query";
import { useCan } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { ListScreen, Segmented } from "@/components/shared";

import { useReturnReceipts } from "../queries";

import { ReturnReceiptCard } from "./ReturnReceiptCard";

import type { ReturnReceiptRow } from "../types";

const receiptId = (receipt: ReturnReceiptRow) => receipt.id;

type Tab = "draft" | "all";
const TABS: { value: Tab; label: string }[] = [
  { value: "draft", label: L.tabs.draft },
  { value: "all", label: L.tabs.all },
];

/**
 * `inbound/returns` — return receipts, opening on "Tất cả" (WF05, owner decision; as web `ReturnReceiptList`): the
 * receipts still being received are the `?tab=draft` view. Rows come as the backend gives them, changed last first.
 */
export function ReturnReceiptListScreen() {
  const list = useListParams({ tab: "all" });
  const tab: Tab = list.params.tab === "draft" ? "draft" : "all";
  const query = useReturnReceipts({ statuses: tab === "draft" ? ["DRAFT"] : undefined });
  const screen = useListScreenQuery(query, receiptId);
  const canGoBack = useCanGoBack();
  // Backend phải re-check (BR-14 docs 03 §6): ReturnReceiptController guards goods-receipts:CREATE.
  const canCreate = useCan(GOODS_RECEIPT_PERMISSIONS.create);
  const total = query.totalElements;

  return (
    <View className="flex-1">
      <ScreenHeader title={L.pageTitle} onBack={canGoBack ? () => router.back() : undefined} />
      <ListScreen<ReturnReceiptRow>
        {...screen}
        header={
          <View className="px-[16px] pb-[8px] pt-[12px]">
            <Segmented
              options={TABS}
              value={tab}
              onValueChange={(value) => list.setParam("tab", value)}
            />
          </View>
        }
        caption={
          total === null
            ? undefined
            : `${UI_LABELS.common.showing} ${screen.items.length} / ${total}`
        }
        renderItem={(receipt) => (
          <ReturnReceiptCard
            receipt={receipt}
            onPress={() => router.navigate(MOBILE_ROUTES.returns.detail(receipt.id))}
          />
        )}
        keyExtractor={receiptId}
        // The tab is a view, not a filter: an empty "đang nhận" means nothing is being received.
        hasActiveFilters={false}
        emptyNoData={{ title: L.emptyTitle, description: L.emptyDescription }}
        onClearFilters={list.reset}
        fab={
          canCreate
            ? { label: L.create, onPress: () => router.navigate(MOBILE_ROUTES.returns.create) }
            : undefined
        }
      />
    </View>
  );
}
