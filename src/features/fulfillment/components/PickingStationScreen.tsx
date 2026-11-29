import { router, useCanGoBack } from "expo-router";
import { KeyboardAvoidingView, Platform } from "react-native";

import { FULFILLMENT_PICK_PERMISSIONS, UI_LABELS } from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useAuthStore, usePermissionChecker } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { useFulfillmentTask } from "../queries";

import { PickingStation } from "./PickingStation";
import { taskCode } from "./task-labels";

import type { FulfillmentActor } from "../lifecycle";

const F = UI_LABELS.fulfillment;

/** `fulfillment/picking/[id]` — pick a task's cartons (station; web `PickingDetail` + `PickingWorkArea`). */
export function PickingStationScreen({ id }: { id: string }) {
  useHideTabBar();
  const can = usePermissionChecker();
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const actor: FulfillmentActor = { can, userId };
  const canRead = can(FULFILLMENT_PICK_PERMISSIONS.read);
  const query = useFulfillmentTask(canRead ? id : "");
  const canGoBack = useCanGoBack();
  const task = query.data;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={task ? F.taskTitle(taskCode(task.taskId, task.taskNumber)) : F.pickingTitle}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.picking.list))}
      />
      {!canRead ? (
        <Card className="mx-[16px] p-[16px]">
          <Text tone="secondary">{F.noReadDescription}</Text>
        </Card>
      ) : task ? (
        <PickingStation task={task} actor={actor} />
      ) : query.isError ? (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          title={classifyLoadError(query.error) === "not-found" ? F.notFoundTitle : undefined}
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
