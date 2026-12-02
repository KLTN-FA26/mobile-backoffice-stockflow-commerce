import { CARTON_CHECK_LIMITS, cartonCheckHoldReasonLabel } from "@/constants";
import { CARTON_PAIR_LABELS as P, CARTON_PAIR_LIMITS } from "@/constants/mobile";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { useCartonPairScan } from "./use-carton-pair-scan";

import type { CartonCheckSession } from "../carton-check-types";

const danger = (message: string | undefined) =>
  message ? { tone: "danger" as const, message } : null;

/**
 * Check one carton in one step (mục 6, SPEC-0212 §1.1; as the picking card's two scans): the top field takes the LPN, the
 * bottom field — locked only while the order is held — takes the shipping-label code; a label before any LPN says
 * "Hãy quét LPN trước" and is not sent. A new LPN replaces the one waiting for its label (that carton stays unchecked);
 * a pass clears both; "Quét lại LPN" drops the waiting one. The field never takes the keyboard by
 * itself (scanning.md). Backend phải re-check (every rule of the pair is the BE's).
 */
export function CartonPairScanCard({ session }: { session: CartonCheckSession }) {
  const pair = useCartonPairScan(session);
  const held = session.holdReason
    ? P.held(cartonCheckHoldReasonLabel(session.holdReason))
    : undefined;
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{P.title}</Text>
      <ScanField
        label={P.lpn.label}
        placeholder={P.lpn.placeholder}
        hint={P.lpn.hint}
        maxLength={CARTON_CHECK_LIMITS.lpnMax}
        pending={pair.pending && !pair.lpn}
        onSubmit={pair.scanLpn}
        feedback={
          danger(pair.errors.lpn) ??
          (pair.lpn ? { tone: "positive", message: P.lpnOk(pair.lpn) } : pair.feedback)
        }
      />
      {pair.lpn ? <Button variant="ghost" label={P.rescanLpn} onPress={pair.rescanLpn} /> : null}
      <ScanField
        label={P.label.label}
        placeholder={P.label.placeholder}
        hint={held ?? (pair.lpn ? P.label.hint : P.label.waiting)}
        maxLength={CARTON_PAIR_LIMITS.labelCodeMax}
        disabled={!!held}
        pending={pair.pending && !!pair.lpn}
        onSubmit={pair.scanLabel}
        feedback={danger(pair.errors.label)}
      />
    </Card>
  );
}
