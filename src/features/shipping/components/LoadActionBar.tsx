import { router } from "expo-router";

import { UI_LABELS } from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";

import { hasLoadAction } from "../lifecycle";

import { handoverMissingLines } from "./handover-missing";

import type { AllowedLoadAction } from "../lifecycle";
import type { Load } from "../types";

const M = UI_LABELS.shipping.load.handoverMissing;

/**
 * The load's main action at the bottom (N3): "Xác nhận bàn giao" from "Đã đặt xe" (BE-2: no "Bắt đầu xếp xe", no scanning),
 * which opens the tick screen; locked with every reason right under it. One action only, so no "⋯" sheet. Mobile has no
 * "Gỡ lô khỏi xe" (web only). Backend phải re-check (BR-14/BR-18/BR-23/BR-04): allowedLoadActions and handoverBlockers are UI-only.
 */
export function LoadActionBar({
  load,
  actions,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
}) {
  const handover = hasLoadAction(actions, "handover");
  if (!handover) return null;
  const missing = handoverMissingLines(load);
  const locked = !!handover.disabledReason || missing.length > 0;
  const reason = missing.length > 0 ? [M.title, ...missing].join("\n") : handover.disabledReason;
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
