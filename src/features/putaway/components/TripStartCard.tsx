import { useState } from "react";

import { PUTAWAY_TRIP_LABELS as T, PUTAWAY_TRIP_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { useDefaultWarehouseId } from "@/hooks/use-default-warehouse-id";
import { useSubmitLatch } from "@/hooks/use-submit-latch";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";
import { useCan } from "@/lib/auth";

import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { useOpenTrip } from "../trip-mutations";

import { tripCallbacks } from "./trip-callbacks";

/**
 * No open trip: open one (LOADING) at the warehouse (web `TripStart`, which takes the warehouse-map tab's; mobile the
 * list's warehouse param, else the default warehouse — N9). BR-15: one open trip per person, the BE refuses a second.
 */
export function TripStartCard({
  warehouseId,
  onStale,
}: {
  warehouseId?: string;
  onStale: () => void;
}) {
  // Backend phải re-check (BR-15 docs 05 §6, warehouse-putaway-trips:UPDATE)
  const canOpen = useCan(PUTAWAY_TRIP_PERMISSIONS.update);
  const fallback = useDefaultWarehouseId();
  const target = warehouseId || fallback || "";
  const open = useOpenTrip();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const latch = useSubmitLatch({ loading: open.isPending });

  return (
    <Card className="gap-[12px] p-[16px]">
      <Text weight="semibold">{T.start.title}</Text>
      <Text tone="secondary">{canOpen ? T.start.description : T.start.noPermission}</Text>
      {canOpen && target === "" ? (
        <Text variant="meta" tone="warning">
          {MOBILE_LABELS.putaway.chooseWarehouse}
        </Text>
      ) : null}
      {canOpen ? (
        <Button
          label={T.start.submit}
          className="rounded-full"
          disabled={target === ""}
          loading={open.isPending}
          onPress={() =>
            latch(() =>
              open.mutate(
                { warehouseId: target, idempotencyKey: attempt.keyFor({ warehouseId: target }) },
                tripCallbacks(onStale, () => attempt.reset()),
              ),
            )
          }
        />
      ) : null}
    </Card>
  );
}
