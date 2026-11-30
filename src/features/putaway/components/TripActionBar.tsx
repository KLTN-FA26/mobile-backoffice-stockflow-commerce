import { useState } from "react";

import { PUTAWAY_TRIP_LABELS as T, PUTAWAY_TRIP_STATUS } from "@/constants";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ConfirmSheet } from "@/components/shared";

import { useCloseTrip, useDepartTrip, useForceCloseTrip } from "../trip-mutations";
import { tripProgress } from "../trip-selectors";

import { tripCallbacks } from "./trip-callbacks";

import type { TripActions } from "../trip-lifecycle";
import type { PutawayTrip } from "../types";

export type TripActionBarProps = { trip: PutawayTrip; actions: TripActions; onStale: () => void };

/**
 * The trip's actions at the bottom (N3): "Bắt đầu đi cất" (LOADING, locked on an empty cart with the reason), closing
 * the trip, or a manager closing another worker's (docs 05 §2) — both asked first in the web's words.
 * Backend phải re-check (BR-15, docs 05 §5): tripActions is UI-only.
 */
export function TripActionBar({ trip, actions, onStale }: TripActionBarProps) {
  const depart = useDepartTrip();
  const close = useCloseTrip();
  const forceClose = useForceCloseTrip();
  const [asking, setAsking] = useState(false);
  const force = !actions.close && actions.forceClose;
  if (!actions.close && !force) return null;

  const { onCart } = tripProgress(trip);
  const closeLabel = force
    ? T.close.force
    : trip.status === PUTAWAY_TRIP_STATUS.LOADING
      ? T.close.loadingAction
      : T.close.action;
  const closing = force ? forceClose : close;

  return (
    <>
      <BottomActionBar
        primary={
          actions.depart
            ? {
                label: T.load.depart,
                disabled: actions.departBlocked,
                loading: depart.isPending,
                latch: true,
                onPress: () => depart.mutate({ tripId: trip.id }, tripCallbacks(onStale)),
              }
            : undefined
        }
        disabledReason={actions.depart && actions.departBlocked ? T.load.emptyCart : undefined}
        secondary={[{ label: closeLabel, variant: "danger", onPress: () => setAsking(true) }]}
      />
      <ConfirmSheet
        open={asking}
        onOpenChange={setAsking}
        title={T.close.title}
        description={force ? T.close.forceDescription(onCart) : T.close.description(onCart)}
        confirmLabel={closeLabel}
        closeOnConfirm={false}
        loading={closing.isPending}
        onConfirm={() =>
          closing.mutate(
            { tripId: trip.id },
            tripCallbacks(onStale, () => setAsking(false)),
          )
        }
      />
    </>
  );
}
