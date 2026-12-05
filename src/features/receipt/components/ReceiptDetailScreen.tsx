import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import { RECEIPT_STATUS, UI_LABELS } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { useGoodsReceipt } from "../queries";

import { ReceiptActionBar } from "./ReceiptActionBar";
import { ReceiptLineCard } from "./ReceiptLineCard";
import { ReceiptSummaryCard } from "./ReceiptSummaryCard";

import type { GoodsReceipt } from "../types";

const LABEL = UI_LABELS.receipt;

function linesCopy(receipt: GoodsReceipt): { title: string; description: string } {
  if (receipt.status === RECEIPT_STATUS.DRAFT) {
    return { title: LABEL.linesDraftTitle, description: LABEL.linesDraftDescription };
  }
  if (receipt.status === RECEIPT_STATUS.CANCELLED) {
    return { title: LABEL.linesConfirmedTitle, description: LABEL.linesCancelledDescription };
  }
  return { title: LABEL.linesConfirmedTitle, description: LABEL.linesConfirmedDescription };
}

function Body({ receipt }: { receipt: GoodsReceipt }) {
  const lines = linesCopy(receipt);
  return (
    <>
      <StationScroll contentContainerClassName="gap-[12px] px-[16px] pt-[8px]">
        <ReceiptSummaryCard receipt={receipt} />
        <View className="gap-[4px] pt-[12px]">
          <Text weight="semibold">{lines.title}</Text>
          <Text variant="meta" tone="tertiary">
            {lines.description}
          </Text>
        </View>
        {receipt.lines.length === 0 ? (
          <Text tone="secondary">{LABEL.noCountLines}</Text>
        ) : (
          receipt.lines.map((line) => <ReceiptLineCard key={line.id} line={line} />)
        )}
      </StationScroll>
      <ReceiptActionBar receipt={receipt} />
    </>
  );
}

/** `inbound/receipts/[id]` — one goods receipt and what may be done with it (spec §5.1, web `ReceiptDetail`). */
export function ReceiptDetailScreen({ id }: { id: string }) {
  const query = useGoodsReceipt(id);
  const canGoBack = useCanGoBack();
  const title = query.data?.number ?? LABEL.pageTitle;

  return (
    <View className="flex-1">
      <ScreenHeader
        title={title}
        titleMono={query.data !== undefined}
        onBack={canGoBack ? () => router.back() : undefined}
      />
      {query.data !== undefined ? (
        <Body receipt={query.data} />
      ) : query.isError ? (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          title={classifyLoadError(query.error) === "not-found" ? LABEL.notFoundTitle : undefined}
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : (
        <DetailSkeleton />
      )}
    </View>
  );
}
