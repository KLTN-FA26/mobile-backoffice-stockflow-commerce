import { useState } from "react";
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
import {
  linesComplete,
  nextOpenLine,
  pickIncompleteReason,
  pickProgress,
} from "../pick-line-selectors";
import { usePickLines } from "../queries";

import { PickLineConfirmCard } from "./PickLineConfirmCard";
import { PickLineList } from "./PickLineList";
import { PickTaskActionBar } from "./PickTaskActionBar";
import { StagedShortCard } from "./StagedShortCard";

import type { FulfillmentActor } from "../lifecycle";
import type { FulfillmentTask } from "../types";

/** The station body: progress, the line being worked on, a staged short report, the lines, the task actions. */
export function PickingStation({
  task,
  actor,
}: {
  task: FulfillmentTask;
  actor: FulfillmentActor;
}) {
  const lines = usePickLines(task.taskId, actor.can(FULFILLMENT_PICK_PERMISSIONS.read));
  // UI-only — Backend phải re-check (fulfillment-picking:UPDATE, assignee)
  const canConfirm = canConfirmPickLines(task, actor);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [lastDone, setLastDone] = useState<string | null>(null);
  const [shortLineId, setShortLineId] = useState<string | null>(null);
  const data = lines.data;
  const selected = data?.find((line) => line.lineId === selectedId && isConfirmableLine(line));
  const active = data ? (selected ?? nextOpenLine(data)) : undefined;
  const complete = !!data && linesComplete(data, task);
  const progress = data ? pickProgress(data) : null;
  const shortLine = data?.find((line) => line.lineId === shortLineId);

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
            warehouseId={task.warehouseId}
            line={active}
            canReportShort={canReportShort(task, actor)}
            onReported={() => setLastDone(null)}
            onConfirmed={(line) => {
              setSelectedId(undefined);
              setLastDone(L.done(line.sequenceNo));
            }}
          />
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
          activeLineId={canConfirm ? active?.lineId : undefined}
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
