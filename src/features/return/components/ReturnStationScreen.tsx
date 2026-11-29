import { router, useCanGoBack } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { MOBILE_ROUTES } from "@/constants/mobile";
import { RETURN_RECEIPT_STATUS_BY_API } from "@/constants/returns";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useAuthStore, usePermissionChecker } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState, StatusDot } from "@/components/shared";
import { toast } from "@/components/shared/Toast";
import { Text } from "@/components/ui";

import { returnErrorMessage } from "../errors";
import { allowedReturnReceiptActions, returnReceiptConfirmBlock } from "../lifecycle";
import { useRemoveReturnCarton } from "../mutations";
import { useReturnReceipt } from "../queries";
import { scanProgress } from "../selectors";

import { ReturnCartonList } from "./ReturnCartonList";
import { ReturnScanCard } from "./ReturnScanCard";
import { ReturnStationActions } from "./ReturnStationActions";

import type { ReturnReceipt } from "../types";

const L = RETURN_RECEIPT_LABELS;
const D = L.detail;

function Station({ receipt }: { receipt: ReturnReceipt }) {
  const can = usePermissionChecker();
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const remove = useRemoveReturnCarton();
  // UI-only — Backend phải re-check (BR-14 docs 03 §6: `procurement-goods-receipts:UPDATE`, phiếu DRAFT)
  const actions = allowedReturnReceiptActions(receipt, can);
  // WF-05 Q-18: phiếu có thùng mở / hàng lẻ — chỉ Quản lý kho, khác người đếm (BE kiểm lại)
  const confirmBlock = actions.includes("confirm")
    ? returnReceiptConfirmBlock(receipt, can, userId)
    : null;
  const progress = scanProgress(receipt);

  return (
    <>
      <ScrollView
        contentContainerClassName="gap-[12px] px-[16px] pb-[24px] pt-[8px]"
        keyboardShouldPersistTaps="handled"
      >
        <Card className="flex-row items-center justify-between gap-[12px] p-[16px]">
          <Text weight="semibold" className="tabular-nums">
            {D.progress(progress.scanned, progress.expected)}
          </Text>
          <StatusDot domain="receipt" status={RETURN_RECEIPT_STATUS_BY_API[receipt.status]} />
        </Card>
        {actions.includes("scan") ? <ReturnScanCard receipt={receipt} /> : null}
        <ReturnCartonList
          receipt={receipt}
          removing={remove.isPending}
          onRemove={
            actions.includes("remove")
              ? (lpn) =>
                  remove.mutate(
                    { id: receipt.id, lpn },
                    // Web shows nothing on a failed removal; every state needs UI here (CLAUDE.md)
                    { onError: (error) => toast.error(returnErrorMessage(error)) },
                  )
              : undefined
          }
        />
      </ScrollView>
      <ReturnStationActions receipt={receipt} actions={actions} confirmBlock={confirmBlock} />
    </>
  );
}

/**
 * `inbound/returns/[id]` — the return receipt's scan station (mobile-backoffice.md "Trạm", web `ReturnReceiptDetail`):
 * progress against the source, the card being worked on (scan + carton state), the scanned cartons, then confirm / cancel.
 */
export function ReturnStationScreen({ id }: { id: string }) {
  useHideTabBar();
  const query = useReturnReceipt(id);
  const canGoBack = useCanGoBack();

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={query.data?.number ?? L.pageTitle}
        titleMono={query.data !== undefined}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.returns.list))}
      />
      {query.data !== undefined ? (
        <Station receipt={query.data} />
      ) : query.isError ? (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : (
        <DetailSkeleton />
      )}
    </KeyboardAvoidingView>
  );
}
