import { PUTAWAY_EXECUTE_LABELS as L } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";
import { PUTAWAY_TRIP_MOBILE_LABELS as PT } from "@/constants/mobile/putaway";

import { SelectSheet } from "@/components/shared";

import { useTripBinOptions } from "../redelivery-queries";
import { binOptionLabel, chosenBin, optionsOf } from "../redelivery-selectors";

import type { PutawayTripCarton } from "../types";

/**
 * "Đổi bin" of a carton on its way (web `TripPutawayRow` dropdown): the bins BE offers it now, best first, with the
 * room left in each; the one it holds is ticked. Read when opened (`staleTime: 0`), since every carton's hold moves
 * what is free for the others.
 */
export function TripBinSheet({
  tripId,
  carton,
  onClose,
  onChoose,
}: {
  tripId: string;
  /** The carton to choose for; null = closed. */
  carton: PutawayTripCarton | null;
  onClose: () => void;
  onChoose: (carton: PutawayTripCarton, locationCode: string) => void;
}) {
  const query = useTripBinOptions(tripId, carton !== null);
  const options = carton ? optionsOf(query.data, carton) : undefined;
  const chosen = carton ? chosenBin(carton, options) : null;
  const emptyText = query.isPending
    ? MOBILE_LABELS.loading
    : query.isError
      ? L.loadOptionsFailed
      : L.noBin;

  return (
    <SelectSheet
      open={carton !== null}
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={carton ? PT.reassign(carton.lpn) : ""}
      searchable
      emptyText={emptyText}
      options={(options?.options ?? []).map((option) => ({
        value: option.locationCode,
        label: binOptionLabel(option),
      }))}
      value={chosen?.locationCode ?? null}
      onSelect={(code) => {
        if (carton && typeof code === "string" && code !== chosen?.locationCode)
          onChoose(carton, code);
      }}
    />
  );
}
