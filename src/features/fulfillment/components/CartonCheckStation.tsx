import { useState } from "react";
import { ScrollView } from "react-native";

import { PACK_STATUS, UI_LABELS, cartonCheckHoldReasonLabel as holdLabel } from "@/constants";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { toast } from "@/components/shared/Toast";

import { cartonCheckErrorMessage } from "../carton-check-errors";
import { useStartCartonCheck } from "../carton-check-mutations";

import { CartonCardList } from "./CartonCardList";
import { CartonCheckSummary } from "./CartonCheckSummary";
import { CartonPairScanCard } from "./CartonPairScanCard";
import { CompleteCartonCheckSheet } from "./CompleteCartonCheckSheet";
import { RemoveCartonSheet } from "./RemoveCartonSheet";

import type { CartonCheckAccess } from "../carton-check-lifecycle";
import type { Carton, CartonCheckSession } from "../carton-check-types";

const C = UI_LABELS.cartonCheck;
const N = C.notice;

/** Web `CartonCheckStatusCard` `noActionText`: why nothing is offered (done, cancelled, view only). */
function noActionText(session: CartonCheckSession, access: CartonCheckAccess): string | null {
  if (session.status === PACK_STATUS.COMPLETED) return N.readOnlyDone;
  if (session.status === PACK_STATUS.CANCELLED) return N.cancelled;
  if (!access.canPack) return N.viewOnly;
  return null;
}

export type CartonCheckStationProps = {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  waitingPick: boolean;
};

/**
 * The carton check station (web `CartonCheckStation`): summary and notices, the two-scan card (LPN, then shipping-label
 * code) while the session is the user's to work, the cartons with remove, and "Bắt đầu" / "Hoàn tất" at the bottom.
 * Labels are issued and printed on the web (this app does not print). A held order still scans the LPN; the label
 * scan and completing wait for Sale (WF4-K2). Backend phải re-check (docs 08, packing:UPDATE / APPROVE).
 */
export function CartonCheckStation({ session, access, waitingPick }: CartonCheckStationProps) {
  const start = useStartCartonCheck();
  const [removing, setRemoving] = useState<Carton | null>(null);
  const [completing, setCompleting] = useState(false);
  const onError = (error: unknown) =>
    toast.error(cartonCheckErrorMessage(error, { starterName: session.startedByName }));
  const idle = noActionText(session, access);
  const held = session.holdReason ? C.hold.blocked(holdLabel(session.holdReason)) : undefined;

  return (
    <>
      <ScrollView
        contentContainerClassName="gap-[12px] px-[16px] pb-[24px] pt-[8px]"
        keyboardShouldPersistTaps="handled"
      >
        <CartonCheckSummary session={session} access={access} waitingPick={waitingPick} />
        {access.canWork ? <CartonPairScanCard session={session} /> : null}
        <CartonCardList session={session} access={access} onRemove={setRemoving} />
      </ScrollView>
      {access.canStart && !waitingPick ? (
        <BottomActionBar
          primary={{
            label: C.action.start,
            loading: start.isPending,
            latch: true,
            onPress: () => start.mutate(session.taskId, { onError }),
          }}
        />
      ) : access.canWork ? (
        <BottomActionBar
          primary={{
            label: C.action.complete,
            disabled: access.held,
            onPress: () => setCompleting(true),
          }}
          disabledReason={held}
        />
      ) : idle && !waitingPick ? (
        <BottomActionBar disabledReason={idle} />
      ) : null}
      {removing ? (
        <RemoveCartonSheet session={session} carton={removing} onClose={() => setRemoving(null)} />
      ) : null}
      {completing ? (
        <CompleteCartonCheckSheet session={session} onClose={() => setCompleting(false)} />
      ) : null}
    </>
  );
}
