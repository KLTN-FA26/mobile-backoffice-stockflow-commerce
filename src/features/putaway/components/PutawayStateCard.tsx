import { router } from "expo-router";

import { PUTAWAY_DETAIL_LABELS as D, PUTAWAY_TRIP_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { useDefaultWarehouseId } from "@/hooks/use-default-warehouse-id";
import { useCan } from "@/lib/auth";

import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { usePutawayTasks } from "../queries";
import { nextPendingTask } from "../selectors";

import type { PutawayTaskGate } from "../lifecycle";
import type { PutawayTask } from "../types";

type Reason = Extract<PutawayTaskGate, { canConfirm: false }>["reason"];

/** Done: the next waiting carton of the warehouse, one tap, carrying the bin just used (web S13-2). */
function NextCarton({ task }: { task: PutawayTask }) {
  const fallback = useDefaultWarehouseId();
  const warehouseId = task.warehouseId ?? fallback ?? "";
  const pending = usePutawayTasks({ warehouseId }, { enabled: warehouseId !== "" });
  // Backend phải re-check (docs 05 §4.5: warehouse-putaway-trips)
  const canTrip = useCan(PUTAWAY_TRIP_PERMISSIONS.viewPage);
  const next = nextPendingTask(pending.data?.items ?? [], task.id);
  // Review: a failed lookup offers a retry, and the list is still one tap away
  if (pending.isError && !pending.data) {
    return (
      <>
        <Button
          variant="secondary"
          label={MOBILE_LABELS.retry}
          loading={pending.isRefetching}
          onPress={() => void pending.refetch()}
        />
        <Button
          variant="ghost"
          label={D.backToList}
          onPress={() => router.navigate(MOBILE_ROUTES.putaway.list)}
        />
      </>
    );
  }
  if (!pending.data) return null;
  if (!next.task) {
    return (
      <>
        <Text variant="meta" tone="secondary">
          {D.nextCartonLast}
        </Text>
        <Button
          variant="secondary"
          label={D.backToList}
          onPress={() => router.navigate(MOBILE_ROUTES.putaway.list)}
        />
      </>
    );
  }
  const target = next.task.id;
  const bin = task.targetLocationCode;
  return (
    <>
      <Button
        label={D.nextCarton(next.remaining)}
        className="rounded-full"
        onPress={() =>
          router.replace({
            pathname: MOBILE_ROUTES.putaway.task(target),
            params: bin ? { bin } : {},
          })
        }
      />
      {next.remaining >= 2 && canTrip ? (
        <Button
          variant="ghost"
          label={D.openTrip}
          onPress={() =>
            router.navigate({
              pathname: MOBILE_ROUTES.putaway.myTrip,
              params: warehouseId ? { warehouseId } : {},
            })
          }
        />
      ) : null}
    </>
  );
}

/**
 * When the carton cannot be put away (web `PutawayStateCard`): done (its bin; BR-06 a correction is a move), closed,
 * or read only. No mutating button (action-gating: terminal → none).
 */
export function PutawayStateCard({ task, reason }: { task: PutawayTask; reason: Reason }) {
  if (reason !== "done") {
    return (
      <Card className="gap-[8px] p-[16px]">
        <Text weight="semibold">{D.confirmTitle}</Text>
        <Text tone="secondary">{reason === "closed" ? D.cancelledNote : D.readOnly}</Text>
      </Card>
    );
  }
  return (
    <Card className="gap-[12px] p-[16px]">
      <Text weight="semibold">{D.doneTitle}</Text>
      <Text variant="meta" tone="secondary">
        {D.doneNote}
      </Text>
      <NextCarton task={task} />
    </Card>
  );
}
