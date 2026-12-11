import { useState } from "react";
import { View } from "react-native";

import { DRIVER_TRIP_LABELS as L, MOBILE_LABELS } from "@/constants/mobile";

import { usePermissionChecker } from "@/lib/auth";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ConfirmSheet } from "@/components/shared";
import { Text } from "@/components/ui";

import { driverTripActions } from "../lifecycle";
import { useDepartDriverTrip, useReturnDriverTrip } from "../mutations";

import type { DriverTripDetail } from "../types";

/**
 * The trip's main action at the bottom (N3), one at a time in the order of the journey (docs 09 §4.5): "Rời kho" (DISPATCHED, not
 * left yet) → "Về kho" once left — confirmed in a sheet, and locked with the stops still without a result listed under it (BR-55).
 * "Đã tới nơi" sits on each stop. No action → the sentence that says why (assigned: the warehouse hands over first; done).
 * Each sends the trip's `version`; the trip reloads after it (mutations). Backend phải re-check (BR-51, BR-55).
 */
export function DriverTripActionBar({ trip }: { trip: DriverTripDetail }) {
  const can = usePermissionChecker();
  const gate = driverTripActions(trip, { can });
  const depart = useDepartDriverTrip();
  const giveBack = useReturnDriverTrip();
  const [confirming, setConfirming] = useState(false);
  const input = { loadId: trip.loadId, version: trip.version };

  if (gate.action === undefined) {
    return (
      <View className="border-t border-border-default bg-bg-surface px-[16px] py-[12px]">
        <Text tone="secondary">{gate.note}</Text>
      </View>
    );
  }

  if (gate.action.code === "depart") {
    return (
      <BottomActionBar
        primary={{
          label: L.actions.depart,
          latch: true,
          loading: depart.isPending,
          onPress: () => depart.mutate(input),
        }}
      />
    );
  }

  const reason = gate.action.disabledReason;
  return (
    <>
      <BottomActionBar
        primary={{
          label: L.actions.return,
          disabled: reason !== undefined,
          onPress: () => setConfirming(true),
        }}
        disabledReason={reason}
      />
      <ConfirmSheet
        open={confirming}
        onOpenChange={setConfirming}
        title={L.confirmReturn.title}
        description={L.confirmReturn.description}
        confirmLabel={L.actions.return}
        cancelLabel={MOBILE_LABELS.cancel}
        variant="default"
        closeOnConfirm={false}
        loading={giveBack.isPending}
        onConfirm={() =>
          giveBack.mutate(input, {
            // Closed either way: on a failure the trip reloads and the bar says what is left.
            onSettled: () => setConfirming(false),
          })
        }
      />
    </>
  );
}
