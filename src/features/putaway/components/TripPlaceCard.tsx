import { PUTAWAY_DETAIL_LABELS as D, PUTAWAY_LIMITS, PUTAWAY_TRIP_LABELS as T } from "@/constants";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card, InfoRow } from "@/components/shared";
import { Text } from "@/components/ui";

import { useTripPlace } from "./use-trip-place";

const danger = (message: string | undefined) =>
  message ? { tone: "danger" as const, message } : null;

/** Place cartons (IN_PROGRESS, web `TripPlaceCard`): the bin, then the LPN. */
export function TripPlaceCard({ tripId, onStale }: { tripId: string; onStale: () => void }) {
  const place = useTripPlace(tripId, onStale);
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{T.place.title}</Text>
      <ScanField
        label={T.place.bin}
        placeholder={T.place.binPlaceholder}
        hint={T.place.binHint}
        maxLength={PUTAWAY_LIMITS.codeMax}
        onSubmit={place.scanBin}
        feedback={danger(place.errors.locationCode)}
        autoFocus
      />
      <InfoRow label={D.target} value={place.bin || "—"} mono />
      <ScanField
        label={T.place.lpn}
        placeholder={T.place.lpnPlaceholder}
        hint={T.place.lpnHint}
        maxLength={PUTAWAY_LIMITS.lpnMax}
        onSubmit={place.scanLpn}
        pending={place.pending}
        feedback={danger(place.errors.lpn)}
      />
    </Card>
  );
}
