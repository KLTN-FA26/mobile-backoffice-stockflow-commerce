import { useState } from "react";
import { ScrollView, View } from "react-native";

import {
  CARTON_CHECK_LIMITS,
  PACK_STATUS,
  UI_LABELS,
  cartonCheckHoldReasonLabel,
} from "@/constants";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { toast } from "@/components/shared/Toast";
import { Button, Text } from "@/components/ui";

import { cartonCheckErrorMessage } from "../carton-check-errors";
import { labelableCartons } from "../carton-check-lifecycle";
import { useLabelCartons, useStartCartonCheck } from "../carton-check-mutations";

import { CartonCardList } from "./CartonCardList";
import { CartonCheckSummary } from "./CartonCheckSummary";
import { CompleteCartonCheckSheet } from "./CompleteCartonCheckSheet";
import { RemoveCartonSheet } from "./RemoveCartonSheet";
import { useCartonScan } from "./use-carton-scan";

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

function ScanCard({ session }: { session: CartonCheckSession }) {
  const scan = useCartonScan(session);
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{C.scan.title}</Text>
      <ScanField
        label={C.scan.label}
        placeholder={C.scan.placeholder}
        hint={C.scan.hint}
        maxLength={CARTON_CHECK_LIMITS.lpnMax}
        onSubmit={scan.onScan}
        pending={scan.queued > 0}
        feedback={scan.feedback}
        autoFocus
      />
    </Card>
  );
}

export type CartonCheckStationProps = {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  waitingPick: boolean;
};

/**
 * The carton check station (web `CartonCheckStation`): summary and notices, the scan card while the session is the
 * user's to work, the cartons with label / remove, and "Bắt đầu" / "Hoàn tất" at the bottom. A held order still scans;
 * labeling and completing wait for Sale (WF4-K2). Backend phải re-check (docs 08, packing:UPDATE / APPROVE).
 */
export function CartonCheckStation({ session, access, waitingPick }: CartonCheckStationProps) {
  const start = useStartCartonCheck();
  const label = useLabelCartons();
  const [removing, setRemoving] = useState<Carton | null>(null);
  const [completing, setCompleting] = useState(false);
  const labelable = labelableCartons(session);
  const onError = (error: unknown) =>
    toast.error(cartonCheckErrorMessage(error, { starterName: session.startedByName }));
  const labelLpns = (lpns: string[]) => label.mutate({ taskId: session.taskId, lpns }, { onError });
  const idle = noActionText(session, access);
  const held = session.holdReason
    ? C.hold.blocked(cartonCheckHoldReasonLabel(session.holdReason))
    : undefined;

  return (
    <>
      <ScrollView
        contentContainerClassName="gap-[12px] px-[16px] pb-[24px] pt-[8px]"
        keyboardShouldPersistTaps="handled"
      >
        <CartonCheckSummary session={session} access={access} waitingPick={waitingPick} />
        {access.canWork ? <ScanCard session={session} /> : null}
        {access.canWork && labelable.length > 0 ? (
          <View className="gap-[4px]">
            <Button
              variant="secondary"
              label={C.action.labelAll}
              disabled={label.isPending || access.held}
              onPress={() => labelLpns(labelable.map((carton) => carton.lpn))}
            />
            {held ? (
              <Text variant="meta" tone="warning">
                {held}
              </Text>
            ) : null}
          </View>
        ) : null}
        <CartonCardList
          session={session}
          access={access}
          labeling={label.isPending}
          onLabel={(carton) => labelLpns([carton.lpn])}
          onRemove={setRemoving}
        />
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
