import { View } from "react-native";

import { UI_LABELS } from "@/constants";

import { formatDateTime } from "@/lib/format";

import { RecordCard, StatusDot } from "@/components/shared";

import { assigneeLabel, orderLabel, taskCode } from "./task-labels";

import type { FulfillmentTask } from "../types";

const FIELD = UI_LABELS.fulfillment.field;

export type PickingTaskCardProps = {
  task: FulfillmentTask;
  selfId: string | null;
  onPress: () => void;
};

/** One picking task (web task columns → a card, N2): number, pick + pack status, order, assignee, when assigned. */
export function PickingTaskCard({ task, selfId, onPress }: PickingTaskCardProps) {
  const code = taskCode(task.taskId, task.taskNumber);
  return (
    <RecordCard
      title={code}
      titleMono
      status={
        <View className="items-end gap-[4px]">
          <StatusDot domain="pick" status={task.pickStatus} />
          <StatusDot domain="pack" status={task.packStatus} />
        </View>
      }
      subtitle={`${FIELD.order}: ${orderLabel(task.orderId, task.orderNumber)} · ${FIELD.assignee}: ${assigneeLabel(task.assignedUserId, task.assignedUserName, selfId)}`}
      meta={task.assignedAt ? `${FIELD.assignedAt}: ${formatDateTime(task.assignedAt)}` : undefined}
      onPress={onPress}
      accessibilityLabel={code}
    />
  );
}
