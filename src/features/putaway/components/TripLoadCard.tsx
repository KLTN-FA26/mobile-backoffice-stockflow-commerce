import { PUTAWAY_LIMITS, PUTAWAY_TRIP_LABELS as T } from "@/constants";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { PendingScan } from "./PendingScan";
import { useTripLoad } from "./use-trip-load";

/** Load the cart (LOADING, web `TripLoadCard`): scan an LPN, the field stays ready for the next carton. */
export function TripLoadCard({ tripId, onStale }: { tripId: string; onStale: () => void }) {
  const load = useTripLoad(tripId, onStale);
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{T.load.title}</Text>
      <ScanField
        label={T.load.field}
        placeholder={T.load.placeholder}
        hint={T.load.hint}
        maxLength={PUTAWAY_LIMITS.lpnMax}
        onSubmit={load.submit}
        pending={load.sending}
        feedback={load.feedback}
        autoFocus
      />
      {load.pending === null ? null : (
        <PendingScan code={load.pending} onResend={load.resend} onSkip={load.skip} />
      )}
    </Card>
  );
}
