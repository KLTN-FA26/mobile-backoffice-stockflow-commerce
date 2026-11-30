import { router } from "expo-router";
import { useState } from "react";

import { UI_LABELS } from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ConfirmSheet } from "@/components/shared";

import { hasLoadAction } from "../lifecycle";
import { useStartLoading } from "../mutations";

import { handoverMissingLines } from "./handover-missing";

import type { AllowedLoadAction } from "../lifecycle";
import type { Load } from "../types";

const S = UI_LABELS.shipping.ftl.startDialog;
const M = UI_LABELS.shipping.load.handoverMissing;

/**
 * The load's main action at the bottom (N3): "Bắt đầu xếp hàng" once the truck is booked (asked first: BR-14, the plan
 * cannot reopen after it), or "Xác nhận bàn giao" while loading, locked with every reason right under it.
 * Backend phải re-check (BR-14/BR-18/BR-23/BR-04): allowedLoadActions and handoverBlockers are UI-only.
 */
export function LoadActionBar({
  load,
  actions,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
}) {
  const start = useStartLoading();
  const [asking, setAsking] = useState(false);
  const canStart = !!hasLoadAction(actions, "startLoading");
  const handover = hasLoadAction(actions, "handover");
  if (!canStart && !handover) return null;

  if (canStart) {
    return (
      <>
        <BottomActionBar primary={{ label: S.confirm, onPress: () => setAsking(true) }} />
        <ConfirmSheet
          open={asking}
          onOpenChange={(open) => !start.isPending && setAsking(open)}
          title={`${S.title} ${load.code}`}
          description={S.description}
          confirmLabel={S.confirm}
          closeOnConfirm={false}
          loading={start.isPending}
          onConfirm={() =>
            start.mutate({ loadId: load.loadId }, { onSettled: () => setAsking(false) })
          }
        />
      </>
    );
  }

  const missing = handoverMissingLines(load);
  const locked = !!handover?.disabledReason || missing.length > 0;
  const reason = missing.length > 0 ? [M.title, ...missing].join("\n") : handover?.disabledReason;
  return (
    <BottomActionBar
      primary={{
        label: UI_LABELS.shipping.load.actions.handover,
        disabled: locked,
        onPress: () => router.navigate(MOBILE_ROUTES.loads.handover(load.loadId)),
      }}
      disabledReason={locked ? reason : undefined}
    />
  );
}
