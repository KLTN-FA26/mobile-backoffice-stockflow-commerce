import { UI_LABELS } from "@/constants";

import { shortId } from "../selectors";

/** Web `components/primitives.tsx` (components are not copied): the readable task number, else a short id. */
export function taskCode(taskId: string, taskNumber?: string | null): string {
  return taskNumber || shortId(taskId);
}

/** The order number the BE sends with a task (SCRUM-466); else a short id. */
export function orderLabel(orderId: string, orderNumber?: string | null): string {
  return orderNumber || shortId(orderId);
}

/** The assignee: oneself → "Tôi"; the BE's name; else a short id. */
export function assigneeLabel(
  userId: string | null | undefined,
  userName: string | null | undefined,
  selfId: string | null,
): string {
  if (!userId) return "—";
  if (userId === selfId) return UI_LABELS.fulfillment.self;
  return userName || shortId(userId);
}
