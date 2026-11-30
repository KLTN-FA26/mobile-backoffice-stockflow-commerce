import { useRef } from "react";

import { PUTAWAY_DETAIL_LABELS as D, PUTAWAY_LIMITS, PUTAWAY_TRIP_LABELS as T } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card, InfoRow } from "@/components/shared";
import { Text } from "@/components/ui";

import { useTripPlace } from "./use-trip-place";

import type { ScanFieldHandle } from "@/components/mobile/scan/ScanField";

const danger = (message: string | undefined) =>
  message ? { tone: "danger" as const, message } : null;

/** Place cartons (IN_PROGRESS, web `TripPlaceCard`): the bin, then the LPN. */
export function TripPlaceCard({ tripId, onStale }: { tripId: string; onStale: () => void }) {
  // As the web: the bin hands the keyboard to the LPN field, a placed carton hands it back to the bin field
  const binField = useRef<ScanFieldHandle>(null);
  const lpnField = useRef<ScanFieldHandle>(null);
  const scanned = useScanFeedback();
  const place = useTripPlace(tripId, onStale, () => binField.current?.focus());
  const takeBin = (code: string) => {
    place.scanBin(code);
    scanned.show({ tone: "positive", message: MOBILE_LABELS.scan.accepted(code) });
    lpnField.current?.focus();
  };
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{T.place.title}</Text>
      <ScanField
        ref={binField}
        label={T.place.bin}
        placeholder={T.place.binPlaceholder}
        hint={T.place.binHint}
        maxLength={PUTAWAY_LIMITS.codeMax}
        onSubmit={takeBin}
        feedback={danger(place.errors.locationCode) ?? scanned.feedback}
        autoFocus
      />
      <InfoRow label={D.target} value={place.bin || "—"} mono />
      <ScanField
        ref={lpnField}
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
