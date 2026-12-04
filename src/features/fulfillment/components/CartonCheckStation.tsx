import { useState } from "react";
import { View } from "react-native";

import { PACK_STATUS, UI_LABELS } from "@/constants";
import { CARTON_PRINT_LABELS as P } from "@/constants/mobile";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { StationScroll } from "@/components/mobile/StationScroll";
import { Text } from "@/components/ui";

import { completeBlockedReason } from "../complete-blocked";

import { CartonCardList } from "./CartonCardList";
import { CartonCheckSummary } from "./CartonCheckSummary";
import { CartonScanCard } from "./CartonScanCard";
import { CompleteCartonCheckSheet } from "./CompleteCartonCheckSheet";
import { RemoveCartonSheet } from "./RemoveCartonSheet";
import { useStartCheck } from "./use-start-check";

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
 * The carton check station (web `CartonCheckStation`, BE-1 04/12/2026): summary and notices, "Thử quét" (reads, writes nothing),
 * the cartons with remove, and "Bắt đầu" / "Đã kiểm thùng" at the bottom. The set of labels is printed on the web (this app does
 * not print and links nowhere): "Đã kiểm thùng" is locked, with the line saying why, until it was (MOB-LINK). A held order waits
 * for Sale (WF4-K2). Backend phải re-check (docs 08, packing:UPDATE / APPROVE).
 */
export function CartonCheckStation({ session, access, waitingPick }: CartonCheckStationProps) {
  const start = useStartCheck(session);
  const [removing, setRemoving] = useState<Carton | null>(null);
  const [completing, setCompleting] = useState(false);
  const idle = noActionText(session, access);
  const blocked = completeBlockedReason(session) ?? undefined;
  // "Thử quét" only reads (packages:READ): any reader of a started session may try a code. Backend phải re-check.
  const canTry =
    access.canRead &&
    (session.status === PACK_STATUS.IN_PROGRESS || session.status === PACK_STATUS.COMPLETED);

  return (
    <>
      <StationScroll
        contentContainerClassName="gap-[12px] px-[16px] pt-[8px]"
        keyboardShouldPersistTaps="handled"
      >
        <CartonCheckSummary session={session} access={access} waitingPick={waitingPick} />
        {start.error ? (
          <View accessible accessibilityRole="alert">
            <Text variant="meta" tone="danger">
              {start.error}
            </Text>
          </View>
        ) : null}
        {canTry ? <CartonScanCard session={session} /> : null}
        <CartonCardList session={session} access={access} onRemove={setRemoving} />
      </StationScroll>
      {access.canStart && !waitingPick ? (
        <BottomActionBar
          primary={{
            label: C.action.start,
            loading: start.starting,
            latch: true,
            onPress: start.start,
          }}
        />
      ) : access.canWork ? (
        <BottomActionBar
          primary={{
            label: P.complete.action,
            disabled: blocked !== undefined,
            onPress: () => setCompleting(true),
          }}
          disabledReason={blocked}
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
