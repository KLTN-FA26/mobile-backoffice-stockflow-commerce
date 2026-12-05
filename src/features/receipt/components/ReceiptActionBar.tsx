import { router } from "expo-router";
import { useState } from "react";

import { RECEIPT_COUNT_LABELS, RECEIPT_STATUS, UI_LABELS } from "@/constants";
import { MOBILE_ROUTES, RECEIPT_MOBILE_LABELS } from "@/constants/mobile";
import { RECEIPT_COUNT_MOBILE_LABELS as RC } from "@/constants/mobile/receipt-count";

import { usePermissionChecker } from "@/lib/auth";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ConfirmSheet } from "@/components/shared";

import { allowedReceiptActions, isReceiptTerminal, receiptCountGate } from "../lifecycle";
import { useCancelGoodsReceipt, useConfirmGoodsReceipt } from "../mutations";

import type { GoodsReceipt } from "../types";
import type { ButtonProps } from "@/components/ui";

const LABEL = UI_LABELS.receipt;

function lockReasons(confirm: string | undefined, count: string | undefined): string | undefined {
  const reasons = [confirm, count && `${RECEIPT_COUNT_LABELS.count.title}: ${count}`].filter(
    Boolean,
  );
  return reasons.length > 0 ? reasons.join("\n") : undefined;
}

/**
 * The receipt's actions at the bottom (N3): "Xác nhận nhập kho" as the main one (its lock reason
 * under it), "Kiểm đếm theo thùng" and "Huỷ phiếu" above. Both mutating actions ask first, in the
 * web's words. Backend phải re-check (BR-05, BR-02 docs 03 §6): this is UI-only gating.
 */
export function ReceiptActionBar({ receipt }: { receipt: GoodsReceipt }) {
  const can = usePermissionChecker();
  const confirm = useConfirmGoodsReceipt();
  const cancel = useCancelGoodsReceipt();
  const [asking, setAsking] = useState<"confirm" | "cancel" | null>(null);

  const gate = {
    status: receipt.status,
    lineCount: receipt.lines.length,
    receiptType: receipt.receiptType,
  };
  const actions = allowedReceiptActions(gate, can);
  const confirmAction = actions.find(({ action }) => action.code === "confirm");
  const cancelAction = actions.find(({ action }) => action.code === "cancel");
  const countGate = receiptCountGate(gate, can);

  if (isReceiptTerminal(receipt.status)) return null;
  if (actions.length === 0 && countGate === null) {
    return (
      <BottomActionBar
        disabledReason={
          receipt.status === RECEIPT_STATUS.IN_PUTAWAY
            ? RECEIPT_MOBILE_LABELS.inPutaway
            : LABEL.noActions.viewOnly
        }
      />
    );
  }

  const secondary: ButtonProps[] = [];
  // Counting is the next step while the receipt cannot be confirmed yet: green then (owner, 2026-12-06), white text on
  // the `positive` token; the locked "Xác nhận nhập kho" stays pale blue below
  const countNext = confirmAction === undefined || confirmAction.disabledReason !== undefined;
  if (countGate !== null) {
    secondary.push({
      label: RC.countButton,
      ...(countNext && countGate.disabledReason === undefined
        ? { variant: "primary" as const, className: "border-positive bg-positive" }
        : { variant: "secondary" as const }),
      disabled: countGate.disabledReason !== undefined,
      onPress: () => router.navigate(MOBILE_ROUTES.receipts.count(receipt.id)),
    });
  }
  if (cancelAction) {
    secondary.push({
      label: LABEL.action.cancel,
      variant: "danger",
      onPress: () => setAsking("cancel"),
    });
  }

  return (
    <>
      <BottomActionBar
        primary={
          confirmAction && {
            label: LABEL.action.confirm,
            disabled: confirmAction.disabledReason !== undefined,
            loading: confirm.isPending,
            onPress: () => setAsking("confirm"),
          }
        }
        // Every locked button says why (N7): the main action's reason, then counting's, named.
        disabledReason={lockReasons(confirmAction?.disabledReason, countGate?.disabledReason)}
        secondary={secondary}
      />
      <ConfirmSheet
        open={asking === "confirm"}
        onOpenChange={(open) => setAsking(open ? "confirm" : null)}
        title={LABEL.action.confirm}
        description={LABEL.confirmDialog.confirmDescription(receipt.number)}
        confirmLabel={LABEL.action.confirm}
        variant="default"
        loading={confirm.isPending}
        onConfirm={() => confirm.mutate(receipt.id)}
      />
      <ConfirmSheet
        open={asking === "cancel"}
        onOpenChange={(open) => setAsking(open ? "cancel" : null)}
        title={LABEL.confirmDialog.cancelTitle}
        description={LABEL.confirmDialog.cancelDescription(receipt.number)}
        confirmLabel={LABEL.action.cancel}
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate(receipt.id)}
      />
    </>
  );
}
