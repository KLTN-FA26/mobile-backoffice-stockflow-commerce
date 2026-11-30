import { useState } from "react";

import { UI_LABELS } from "@/constants";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ConfirmSheet } from "@/components/shared";

import { useCompletePicking, useStartPicking } from "../mutations";
import { noActionText } from "../no-action-text";
import { allowedTaskActions } from "../pick-line-lifecycle";

import { taskCode } from "./task-labels";

import type { FulfillmentActor } from "../lifecycle";
import type { FulfillmentTask } from "../types";

const F = UI_LABELS.fulfillment;

export type PickTaskActionBarProps = {
  task: FulfillmentTask;
  actor: FulfillmentActor;
  linesComplete: boolean;
  /** Why "Hoàn tất lấy hàng" is not offered yet (lines left, short lines). */
  incompleteReason?: string;
};

/**
 * The task's picking actions at the bottom (N3; web `TaskActionCard` scope "picking"): "Bắt đầu lấy hàng" in one tap,
 * "Hoàn tất lấy hàng" after asking once every line is picked; otherwise the web's sentence why nothing is offered.
 * Manager-only actions (reassign, destination, dispatch, top-up) are not on this staff app. Backend phải re-check
 * (fulfillment-picking:UPDATE, assignee — BE TaskAccess.requireWorker).
 */
export function PickTaskActionBar({
  task,
  actor,
  linesComplete,
  incompleteReason,
}: PickTaskActionBarProps) {
  const start = useStartPicking();
  const complete = useCompletePicking();
  const [asking, setAsking] = useState(false);
  const actions = allowedTaskActions(task, actor, { linesComplete }).map((action) => action.code);
  const code = taskCode(task.taskId, task.taskNumber);

  if (actions.includes("startPicking")) {
    return (
      <BottomActionBar
        primary={{
          label: F.action.startPicking,
          loading: start.isPending,
          latch: true,
          onPress: () => start.mutate(task.taskId),
        }}
      />
    );
  }
  if (actions.includes("completePicking")) {
    return (
      <>
        <BottomActionBar
          primary={{ label: F.action.completePicking, onPress: () => setAsking(true) }}
        />
        <ConfirmSheet
          open={asking}
          onOpenChange={setAsking}
          title={F.action.completePicking}
          description={F.confirm.completePicking(code)}
          confirmLabel={F.action.completePicking}
          variant="default"
          closeOnConfirm={false}
          loading={complete.isPending}
          onConfirm={() =>
            complete.mutate(task.taskId, {
              onSuccess: () => setAsking(false),
              onError: () => setAsking(false),
            })
          }
        />
      </>
    );
  }
  return (
    <BottomActionBar disabledReason={noActionText(task, actor, "picking", incompleteReason)} />
  );
}
