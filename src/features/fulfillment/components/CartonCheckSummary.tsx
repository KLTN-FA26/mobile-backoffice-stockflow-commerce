import { View } from "react-native";

import { UI_LABELS, cartonCheckHoldReasonLabel } from "@/constants";
import { CARTON_PRINT_LABELS } from "@/constants/mobile";

import { useAuthStore } from "@/lib/auth";
import { formatDateTime, formatMoney } from "@/lib/format";

import { Card, InfoRow, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import { cartonProgress, removedCartons } from "../carton-check-selectors";

import { taskCode } from "./task-labels";

import type { CartonCheckAccess } from "../carton-check-lifecycle";
import type { CartonCheckSession } from "../carton-check-types";

const C = UI_LABELS.cartonCheck;
const N = C.notice;

function Note({ tone, text }: { tone: "warning" | "secondary"; text: string }) {
  return (
    <Text variant="meta" tone={tone}>
      {text}
    </Text>
  );
}

/**
 * The session at a glance (web `CartonCheckStatusCard` + `CartonCheckNotices`): order, status, who checks, when; then the
 * notices — held order, someone else's session, a manager assisting, waiting for picking, unmeasured SKUs, removed
 * cartons.
 */
export function CartonCheckSummary(props: {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  waitingPick: boolean;
}) {
  const { session, access, waitingPick } = props;
  const selfName = useAuthStore((state) => state.user?.fullName ?? null);
  // Web 05/12: account name, never "Bạn" — own session without a name from the BE falls back to the signed-in name.
  const starter = session.startedByName ?? (access.isOwner ? selfName : null) ?? C.status.waiting;
  const progress = cartonProgress(session);
  const removed = removedCartons(session);
  return (
    <Card className="gap-[8px] p-[16px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text weight="semibold" mono>
          {session.orderNumber ?? taskCode(session.taskId, session.taskNumber)}
        </Text>
        <StatusDot domain="pack" status={session.status} />
      </View>
      <InfoRow label={C.status.starter} value={session.startedBy ? starter : C.status.waiting} />
      {session.startedAt ? (
        <InfoRow label={C.status.startedAt} value={formatDateTime(session.startedAt)} />
      ) : null}
      {session.completedAt ? (
        <InfoRow label={C.status.completedAt} value={formatDateTime(session.completedAt)} />
      ) : null}
      <InfoRow
        label={C.cartons.title}
        value={CARTON_PRINT_LABELS.progress(progress.checked, progress.total)}
      />
      {session.printSet ? (
        <InfoRow
          label={CARTON_PRINT_LABELS.printSetTitle}
          value={CARTON_PRINT_LABELS.printedLine(
            formatDateTime(session.printSet.printedAt),
            session.printSet.printedByName,
          )}
        />
      ) : null}
      {session.holdReason ? (
        <Note
          tone="warning"
          text={`${C.hold.banner(cartonCheckHoldReasonLabel(session.holdReason))}. ${C.hold.bannerDescription}`}
        />
      ) : null}
      {access.takenByOther ? (
        <Note tone="warning" text={starter ? N.takenTitle(starter) : N.takenAnonymous} />
      ) : null}
      {access.managerAssist ? (
        <Note tone="secondary" text={starter ? N.managerTitle(starter) : N.takenAnonymous} />
      ) : null}
      {waitingPick ? <Note tone="secondary" text={N.waitingPick} /> : null}
      {session.paymentDue && session.paymentDue.amount > 0 ? (
        // BR-11: the instalment due before delivery is uncollected; handover will be refused until it is
        <Note
          tone="warning"
          text={`${N.paymentTitle}. ${N.paymentDescription(formatMoney(session.paymentDue.amount, session.paymentDue.currency))}`}
        />
      ) : null}
      {session.skusWithoutCartonSpec.length > 0 ? (
        <Note
          tone="warning"
          text={N.unmeasuredDescription(session.skusWithoutCartonSpec.join(", "))}
        />
      ) : null}
      {removed.length > 0 ? (
        <Note tone="secondary" text={N.removedDescription(removed.map((c) => c.lpn).join(", "))} />
      ) : null}
    </Card>
  );
}
