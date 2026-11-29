import { useRef, useState } from "react";

import {
  INVENTORY_LABELS as L,
  INVENTORY_LIMITS,
  STOCK_ADJUSTMENT_ACTION as A,
} from "@/constants/inventory";

import { useAuthStore, usePermissionChecker } from "@/lib/auth";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ConfirmSheet } from "@/components/shared";

import { inventoryErrorView } from "../errors";
import { allowedAdjustmentActions } from "../lifecycle";
import { useApproveAdjustment, useRejectAdjustment, useWithdrawAdjustment } from "../mutations";
import { adjustmentRejectionInput } from "../schemas";

import type { StockAdjustment } from "../types";
import type { ButtonProps } from "@/components/ui";

type Action = (typeof A)[keyof typeof A];

const LABEL: Record<Action, string> = {
  approve: L.approve,
  reject: L.reject,
  withdraw: L.withdraw,
};
const DESCRIPTION: Record<Action, string> = {
  approve: L.approveDescription,
  reject: L.rejectDescription,
  withdraw: L.withdrawDescription,
};

/**
 * The adjustment's actions (web `AdjustmentActions`): only while pending — the requester withdraws, someone else with
 * APPROVE approves (posts) or rejects with a reason ≤ 500. Each is asked first; a refusal shows in the sheet.
 * Backend phải re-check (docs 20 §5.3, BR-05/06: StockOperationsController).
 */
export function AdjustmentActionBar({ adjustment }: { adjustment: StockAdjustment }) {
  const userId = useAuthStore((state) => state.user?.userId);
  const can = usePermissionChecker();
  const actions = allowedAdjustmentActions(
    adjustment.status,
    can,
    userId,
    adjustment.requestedBy,
    adjustment.reason,
  );
  const approve = useApproveAdjustment();
  const reject = useRejectAdjustment();
  const withdraw = useWithdrawAdjustment();
  const pending = approve.isPending || reject.isPending || withdraw.isPending;
  const [asking, setAsking] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  if (actions.length === 0) return null;

  const ask = (next: Action | null) => {
    setAsking(next);
    setError(null);
  };
  const confirm = async (reason?: string) => {
    if (running.current || !asking) return;
    running.current = true;
    setError(null);
    try {
      const id = adjustment.adjustmentId;
      if (asking === A.APPROVE) await approve.mutateAsync(id);
      if (asking === A.WITHDRAW) await withdraw.mutateAsync(id);
      if (asking === A.REJECT) {
        const input = adjustmentRejectionInput.safeParse({ reason });
        if (!input.success) return setError(input.error.issues[0]?.message ?? L.rejectionReason);
        await reject.mutateAsync({ id, input: input.data });
      }
      setAsking(null);
    } catch (failure: unknown) {
      setError(inventoryErrorView(failure).detail);
    } finally {
      running.current = false;
    }
  };

  const primary = actions.includes(A.APPROVE) ? A.APPROVE : A.WITHDRAW;
  const secondary: ButtonProps[] = actions.includes(A.REJECT)
    ? [{ label: L.reject, variant: "danger", disabled: pending, onPress: () => ask(A.REJECT) }]
    : [];

  return (
    <>
      <BottomActionBar
        primary={{
          label: LABEL[primary],
          variant: primary === A.WITHDRAW ? "secondary" : undefined,
          disabled: pending,
          onPress: () => ask(primary),
        }}
        secondary={secondary}
      />
      {asking ? (
        <ConfirmSheet
          open
          onOpenChange={(open) => (open ? undefined : ask(null))}
          title={LABEL[asking]}
          description={DESCRIPTION[asking]}
          confirmLabel={LABEL[asking]}
          cancelLabel={L.cancel}
          requireReason={asking === A.REJECT}
          reasonLabel={L.rejectionReason}
          reasonMaxLength={INVENTORY_LIMITS.rejectionLength}
          variant={asking === A.APPROVE ? "default" : "danger"}
          closeOnConfirm={false}
          loading={pending}
          error={error ?? undefined}
          onConfirm={(reason) => void confirm(reason)}
        />
      ) : null}
    </>
  );
}
