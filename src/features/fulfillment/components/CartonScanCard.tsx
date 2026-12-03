import { cartonCheckHoldReasonLabel } from "@/constants";
import { CARTON_PAIR_LABELS as P, CARTON_PAIR_LIMITS } from "@/constants/mobile";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { useCartonScan } from "./use-carton-scan";

import type { CartonCheckSession } from "../carton-check-types";

/**
 * Check the cartons with one scan input (owner, 2026-12-03; as the picking station's): scan a carton's LPN, then the
 * codes on shipping labels one after another, in the continuous camera; every label is checked against the last LPN
 * scanned and another LPN switches the carton. "Quét lại LPN" drops the current carton. A held order still scans the
 * LPN; the label scan waits for Sale (hint says why). The field never takes the keyboard by itself (scanning.md).
 * Backend phải re-check (every rule of the pair is the BE's).
 */
export function CartonScanCard({ session }: { session: CartonCheckSession }) {
  const scan = useCartonScan(session);
  const held = session.holdReason
    ? P.held(cartonCheckHoldReasonLabel(session.holdReason))
    : undefined;
  const waiting =
    scan.current && !scan.current.done ? P.field.current(scan.current.lpn) : undefined;
  const hint = held ?? waiting ?? (scan.current ? P.field.next : P.field.hint);
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{P.title}</Text>
      <ScanField
        label={P.field.label}
        placeholder={P.field.placeholder}
        hint={hint}
        maxLength={CARTON_PAIR_LIMITS.labelCodeMax}
        cameraMode="continuous"
        pending={scan.pending}
        onSubmit={scan.scan}
        feedback={scan.feedback}
      />
      {scan.current ? (
        <Button variant="ghost" label={P.rescanLpn} onPress={scan.forgetCarton} />
      ) : null}
    </Card>
  );
}
