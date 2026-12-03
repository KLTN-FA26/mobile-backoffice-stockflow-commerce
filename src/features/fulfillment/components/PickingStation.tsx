import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";

import { FULFILLMENT_PICK_PERMISSIONS, PICK_LINE_LABELS as L } from "@/constants";

import { Card, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import {
  canConfirmPickLines,
  canReportShort,
  isConfirmableLine,
  pickLineAction,
} from "../pick-line-lifecycle";
import { linesComplete, pickIncompleteReason, pickProgress } from "../pick-line-selectors";
import { usePickLines, usePickRoute } from "../queries";

import { PickLineConfirmCard } from "./PickLineConfirmCard";
import { PickLineList } from "./PickLineList";
import { PickScanCard } from "./PickScanCard";
import { PickTaskActionBar } from "./PickTaskActionBar";
import { StagedShortCard } from "./StagedShortCard";
import { usePickScan } from "./use-pick-scan";

import type { FulfillmentActor } from "../lifecycle";
import type { FulfillmentTask } from "../types";
import type { ScrollViewInstance } from "react-native";

/** The station body: progress, the line being worked on, a staged short report, the lines, the task actions. */
export function PickingStation({
  task,
  actor,
}: {
  task: FulfillmentTask;
  actor: FulfillmentActor;
}) {
  const canRead = actor.can(FULFILLMENT_PICK_PERMISSIONS.read);
  const lines = usePickLines(task.taskId, canRead);
  // The BE route is only the suggestion for the next bin; without it the walking order is used
  const route = usePickRoute(task.taskId, canRead);
  // UI-only — Backend phải re-check (fulfillment-picking:UPDATE, assignee)
  const canConfirm = canConfirmPickLines(task, actor);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [lastDone, setLastDone] = useState<string | null>(null);
  const [shortLineId, setShortLineId] = useState<string | null>(null);
  const data = lines.data;
  const pick = usePickScan(task.taskId, data, route.data);
  const scroll = useRef<ScrollViewInstance>(null);
  const selected = data?.find((line) => line.lineId === selectedId && isConfirmableLine(line));
  const complete = !!data && linesComplete(data, task);
  const progress = data ? pickProgress(data) : null;
  const shortLine = data?.find((line) => line.lineId === shortLineId);

  return (
    <>
      <ScrollView
        ref={scroll}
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
        {canConfirm && selected ? (
          <PickLineConfirmCard
            key={selected.lineId}
            taskId={task.taskId}
            warehouseId={task.warehouseId}
            line={selected}
            canReportShort={canReportShort(task, actor)}
            onReported={() => setLastDone(null)}
            onBack={() => setSelectedId(undefined)}
            onConfirmed={(line) => {
              setSelectedId(undefined);
              setLastDone(L.done(line.sequenceNo));
            }}
          />
        ) : canConfirm && data && data.length > 0 ? (
          <PickScanCard pick={pick} warehouseId={task.warehouseId} />
        ) : null}
        {canConfirm && complete && data && data.length > 0 ? (
          <Text tone="secondary">{L.allPicked}</Text>
        ) : null}
        {shortLine ? (
          <StagedShortCard
            taskId={task.taskId}
            line={shortLine}
            onReported={() => setLastDone(null)}
            onDone={() => setShortLineId(null)}
          />
        ) : null}
        <PickLineList
          lines={data}
          error={lines.error}
          onRetry={() => void lines.refetch()}
          activeLineId={canConfirm ? selected?.lineId : undefined}
          binCode={canConfirm ? (pick.bin ?? "") : undefined}
          onScrollTo={(y) => scroll.current?.scrollTo({ y, animated: true })}
          onSelect={canConfirm ? setSelectedId : undefined}
          // UI-only — Backend phải re-check (canReportStagedShort: fulfillment-picking:UPDATE, assignee)
          canShort={(line) =>
            line.lineId !== shortLineId && pickLineAction(task, actor, line) === "reportShort"
          }
          onShort={setShortLineId}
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
