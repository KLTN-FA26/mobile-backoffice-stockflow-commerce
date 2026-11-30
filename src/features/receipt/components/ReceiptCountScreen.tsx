import { router, useCanGoBack } from "expo-router";
import { KeyboardAvoidingView, Platform, View } from "react-native";

import { RECEIPT_COUNT_LABELS, WAREHOUSE_LOCATION_PERMISSIONS } from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useCan, usePermissionChecker } from "@/lib/auth";
import { useProductionOrderRef } from "@/lib/references/production-orders";
import { useWarehouseAreas } from "@/lib/references/warehouse-layout";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { buildCountRows, countSignature } from "../count-selectors";
import { receiptCountGate } from "../lifecycle";
import { useGoodsReceipt } from "../queries";

import { ReceiptCountForm } from "./ReceiptCountForm";

const C = RECEIPT_COUNT_LABELS.count;

function Notice({ text, tone }: { text: string; tone: "secondary" | "danger" | "warning" }) {
  return (
    <View className="rounded-md bg-bg-muted px-[12px] py-[8px]">
      <Text variant="meta" tone={tone}>
        {text}
      </Text>
    </View>
  );
}

/**
 * `inbound/receipts/[id]/count` — the carton count of a draft production receipt (web
 * `ReceiptCountSection`). Lines come from the production order; the receiving areas from the warehouse
 * layout (a single area is filled in). Backend phải re-check (BR-02 docs 03 §6).
 */
export function ReceiptCountScreen({ id }: { id: string }) {
  useHideTabBar();
  const canGoBack = useCanGoBack();
  const receipt = useGoodsReceipt(id);
  const can = usePermissionChecker();
  const gate = receipt.data ? receiptCountGate(receipt.data, can) : null;
  const order = useProductionOrderRef(
    receipt.data?.productionOrderId,
    gate !== null && !gate.disabledReason,
  );
  const canReadLocations = useCan(WAREHOUSE_LOCATION_PERMISSIONS.read);
  const areas = useWarehouseAreas(receipt.data?.warehouseId, canReadLocations);
  // Docs 03 §3 Input: the receiving area is an Area of type RECEIVING of the receiving warehouse
  const receiving = (areas.data ?? []).filter((area) => area.type === "RECEIVING");
  const done = () =>
    canGoBack ? router.back() : router.replace(MOBILE_ROUTES.receipts.detail(id));

  function body() {
    // An error replaces the form only while there is nothing to show: a failed reload keeps the
    // form and the user's edits (TanStack keeps `data` and sets `isError`).
    if (!receipt.data) {
      return receipt.isError ? (
        <LoadErrorState
          kind={classifyLoadError(receipt.error)}
          traceId={receipt.error instanceof ApiError ? receipt.error.traceId : undefined}
          onRetry={() => void receipt.refetch()}
        />
      ) : (
        <DetailSkeleton />
      );
    }
    if (gate === null || gate.disabledReason) {
      return <LoadErrorState kind="forbidden" description={gate?.disabledReason} />;
    }
    if (!order.data) {
      return order.isError ? (
        <LoadErrorState
          kind={classifyLoadError(order.error)}
          title={C.loadError}
          onRetry={() => void order.refetch()}
        />
      ) : (
        <DetailSkeleton />
      );
    }
    if (canReadLocations && areas.isPending) return <DetailSkeleton />;
    const notice = !canReadLocations ? (
      <Notice text={C.noLocationRead} tone="secondary" />
    ) : areas.isError ? (
      <Notice text={C.areasLoadError} tone="danger" />
    ) : receiving.length === 0 ? (
      <Notice text={C.noReceivingArea} tone="warning" />
    ) : undefined;
    const defaultLocation = receiving.length === 1 ? (receiving[0]?.locationCode ?? "") : "";
    return (
      <ReceiptCountForm
        // Saved or changed elsewhere → rebuild from the new data (new cartons have no LPN yet)
        key={countSignature(receipt.data)}
        receiptId={id}
        rows={buildCountRows(receipt.data, order.data.lines, defaultLocation)}
        areas={receiving}
        lot={order.data.code}
        notice={notice}
        onDone={done}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader title={C.title} onBack={done} />
      {body()}
    </KeyboardAvoidingView>
  );
}
