import { useState } from "react";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ConfirmSheet } from "@/components/shared";

import { returnErrorMessage } from "../errors";
import { useCancelReturnReceipt, useConfirmReturnReceipt } from "../mutations";

import type { ReturnReceiptAction, ReturnReceiptConfirmBlock } from "../lifecycle";
import type { ReturnReceipt } from "../types";

const D = RETURN_RECEIPT_LABELS.detail;

export type ReturnStationActionsProps = {
  receipt: ReturnReceipt;
  actions: readonly ReturnReceiptAction[];
  confirmBlock: ReturnReceiptConfirmBlock | null;
};

/**
 * "Xác nhận nhập" (main, locked with its WF-05 Q-18 reason under it) and "Huỷ phiếu", each asked first in the
 * web's words; a refusal shows in the sheet. Backend phải re-check (BR-14 docs 03 §6, WF-05 Q-18).
 */
export function ReturnStationActions({
  receipt,
  actions,
  confirmBlock,
}: ReturnStationActionsProps) {
  const confirm = useConfirmReturnReceipt();
  const cancel = useCancelReturnReceipt();
  const [asking, setAsking] = useState<"confirm" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const onError = (failure: unknown) => setError(returnErrorMessage(failure));
  const ask = (next: "confirm" | "cancel" | null) => {
    setAsking(next);
    setError(null);
  };
  const close = { onSuccess: () => ask(null), onError };

  const canConfirm = actions.includes("confirm");
  const canCancel = actions.includes("cancel");
  if (!canConfirm && !canCancel) return null;

  return (
    <>
      <BottomActionBar
        primary={
          canConfirm
            ? {
                label: D.confirm,
                disabled: confirmBlock !== null,
                loading: confirm.isPending,
                onPress: () => ask("confirm"),
              }
            : undefined
        }
        disabledReason={confirmBlock ? D[confirmBlock] : undefined}
        secondary={
          canCancel ? [{ label: D.cancel, variant: "danger", onPress: () => ask("cancel") }] : []
        }
      />
      <ConfirmSheet
        open={asking === "confirm"}
        onOpenChange={(open) => ask(open ? "confirm" : null)}
        title={D.confirmTitle}
        description={D.confirmDescription}
        confirmLabel={D.confirm}
        variant="default"
        closeOnConfirm={false}
        loading={confirm.isPending}
        error={asking === "confirm" ? (error ?? undefined) : undefined}
        onConfirm={() => confirm.mutate({ id: receipt.id }, close)}
      />
      <ConfirmSheet
        open={asking === "cancel"}
        onOpenChange={(open) => ask(open ? "cancel" : null)}
        title={D.cancelTitle}
        description={D.cancelDescription}
        confirmLabel={D.cancel}
        closeOnConfirm={false}
        loading={cancel.isPending}
        error={asking === "cancel" ? (error ?? undefined) : undefined}
        onConfirm={() => cancel.mutate({ id: receipt.id }, close)}
      />
    </>
  );
}
