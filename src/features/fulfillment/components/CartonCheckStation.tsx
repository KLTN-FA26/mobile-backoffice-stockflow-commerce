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
import { LabelPrintBar } from "./LabelPrintBar";
import { RemoveCartonSheet } from "./RemoveCartonSheet";
import { ReprintCartonSheet } from "./ReprintCartonSheet";
import { useLabelPrint } from "./use-label-print";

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
 * code) while the session is the user's to work, the labels line, the cartons with reprint / remove, and "Bắt đầu" /
 * "Hoàn tất" at the bottom. "Bắt đầu" also prints the session's labels once (A1 · LC-IN-0212). A held order still scans
 * the LPN; labels and completing wait for Sale (WF4-K2). Backend phải re-check (docs 08, packing:UPDATE / APPROVE).
 */
export function CartonCheckStation({ session, access, waitingPick }: CartonCheckStationProps) {
  const start = useStartCartonCheck();
  const labels = useLabelPrint(session.startedByName);
  const [removing, setRemoving] = useState<Carton | null>(null);
  const [reprinting, setReprinting] = useState<Carton | null>(null);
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
        <LabelPrintBar session={session} access={access} print={labels} />
        <CartonCardList
          session={session}
          access={access}
          onReprint={setReprinting}
          onRemove={setRemoving}
        />
      </ScrollView>
      {access.canStart && !waitingPick ? (
        <BottomActionBar
          primary={{
            label: C.action.start,
            loading: start.isPending,
            latch: true,
            onPress: () =>
              start.mutate(session.taskId, { onError, onSuccess: labels.issueAndPrint }),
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
      {reprinting ? (
        <ReprintCartonSheet
          session={session}
          carton={reprinting}
          onClose={() => setReprinting(null)}
        />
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
