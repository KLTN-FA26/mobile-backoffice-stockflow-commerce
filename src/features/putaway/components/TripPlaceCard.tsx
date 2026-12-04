import { PUTAWAY_LIMITS, PUTAWAY_TRIP_LABELS as T } from "@/constants";
import { PUTAWAY_SCAN_LABELS as S } from "@/constants/mobile";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { PutawayHeldCodes } from "./PutawayHeldCodes";
import { useTripPlace } from "./use-trip-place";

export type TripPlaceCardProps = {
  tripId: string;
  /** The LPNs of the trip's cartons: how a scanned carton is told from a bin. */
  tripLpns: readonly string[];
  onStale: () => void;
};

/**
 * Place cartons (IN_PROGRESS, web `TripPlaceCard`) with the picking station's smart scan (owner, 2026-12-04): one input
 * and the camera that stays open; the bin and the carton's LPN in either order, told apart on their own, the second one
 * sends. The hint says which code is next. Backend phải re-check (BR-09, every bin rule is the BE's).
 */
export function TripPlaceCard({ tripId, tripLpns, onStale }: TripPlaceCardProps) {
  const place = useTripPlace(tripId, onStale, tripLpns);
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{T.place.title}</Text>
      <ScanField
        label={S.field.label}
        placeholder={S.field.placeholder}
        hint={S.next[place.next === "send" ? "location" : place.next]}
        maxLength={PUTAWAY_LIMITS.codeMax}
        cameraMode="continuous"
        pending={place.pending}
        onSubmit={place.scan}
        feedback={place.feedback}
      />
      <PutawayHeldCodes held={place.held} />
    </Card>
  );
}
