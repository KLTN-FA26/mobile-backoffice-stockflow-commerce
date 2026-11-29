import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { FULFILLMENT_PICK_PERMISSIONS, PICK_LINE_LABELS as L, UI_LABELS } from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useAuthStore, usePermissionChecker } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import { canConfirmPickLines, canReportShort, isConfirmableLine } from "../pick-line-lifecycle";
import {
  linesComplete,
  nextOpenLine,
  pickIncompleteReason,
  pickProgress,
} from "../pick-line-selectors";
import { useFulfillmentTask, usePickLines } from "../queries";

import { PickLineConfirmCard } from "./PickLineConfirmCard";
import { PickLineList } from "./PickLineList";
import { PickTaskActionBar } from "./PickTaskActionBar";
import { taskCode } from "./task-labels";

import type { FulfillmentActor } from "../lifecycle";
import type { FulfillmentTask } from "../types";

const F = UI_LABELS.fulfillment;

function Station({ task, actor }: { task: FulfillmentTask; actor: FulfillmentActor }) {
  const lines = usePickLines(task.taskId, actor.can(FULFILLMENT_PICK_PERMISSIONS.read));
  // UI-only — Backend phải re-check (fulfillment-picking:UPDATE, assignee)
  const canConfirm = canConfirmPickLines(task, actor);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [lastDone, setLastDone] = useState<string | null>(null);
  const data = lines.data;
  const selected = data?.find((line) => line.lineId === selectedId && isConfirmableLine(line));
  const active = data ? (selected ?? nextOpenLine(data)) : undefined;
  const complete = !!data && linesComplete(data, task);
  const progress = data ? pickProgress(data) : null;

  return (
    <>
      <ScrollView
        contentContainerClassName="gap-[12px] px-[16px] pb-[24px] pt-[8px]"
        keyboardShouldPersistTaps="handled"
      >
        <Card className="flex-row items-center justify-between gap-[12px] p-[16px]">
          <Text weight="semibold">
            {progress ? L.progress(progress.picked, progress.total) : L.notPlanned}
          </Text>
          <View className="items-end gap-[4px]">
            <StatusDot domain="pick" status={task.pickStatus} />
            <StatusDot domain="pack" status={task.packStatus} />
          </View>
        </Card>
        {canConfirm && lastDone ? <Text tone="secondary">{lastDone}</Text> : null}
        {canConfirm && active ? (
          <PickLineConfirmCard
            key={active.lineId}
            taskId={task.taskId}
            line={active}
            canReportShort={canReportShort(task, actor)}
            onConfirmed={(line) => {
              setSelectedId(undefined);
              setLastDone(L.done(line.sequenceNo));
            }}
          />
        ) : null}
        {canConfirm && complete && data && data.length > 0 ? (
          <Text tone="secondary">{L.allPicked}</Text>
        ) : null}
        <PickLineList
          lines={data}
          error={lines.error}
          onRetry={() => void lines.refetch()}
          activeLineId={canConfirm ? active?.lineId : undefined}
          onSelect={canConfirm ? setSelectedId : undefined}
        />
      </ScrollView>
      <PickTaskActionBar
        task={task}
        actor={actor}
        linesComplete={complete}
        incompleteReason={canConfirm ? pickIncompleteReason(data, lines.isError, task) : undefined}
      />
    </>
  );
}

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
        <Station task={task} actor={actor} />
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
