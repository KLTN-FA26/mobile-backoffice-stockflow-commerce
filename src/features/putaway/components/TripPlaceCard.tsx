import { router } from "expo-router";

import { PUTAWAY_LIMITS, PUTAWAY_TRIP_LABELS as T } from "@/constants";
import { MOBILE_ROUTES, PUTAWAY_BIN_SCAN_LABELS as B } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { classifyPutawayCode } from "../putaway-scan";

export type TripPlaceCardProps = {
  tripId: string;
  /** The LPNs of the trip's cartons: how a scanned carton is told from a bin. */
  tripLpns: readonly string[];
};

/**
 * Place cartons (IN_PROGRESS, web `TripPlaceCard`), scan by bin (owner, 2026-12-06): the bin first, which opens its
 * screen to scan the cartons into; a carton scanned here is told to scan the bin first. Backend phải re-check (BR-09,
 * every bin rule is the BE's).
 */
export function TripPlaceCard({ tripId, tripLpns }: TripPlaceCardProps) {
  const { feedback, show } = useScanFeedback();
  const scan = (code: string) => {
    if (classifyPutawayCode(code, tripLpns) === "lpn") {
      show({ tone: "danger", message: B.binFirst });
      return;
    }
    router.push(MOBILE_ROUTES.putaway.tripBin(tripId, code.trim()));
  };

  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{T.place.title}</Text>
      <ScanField
        label={B.binField.label}
        placeholder={B.binField.placeholder}
        hint={B.binField.hint}
        maxLength={PUTAWAY_LIMITS.codeMax}
        onSubmit={scan}
        feedback={feedback}
      />
    </Card>
  );
}
