import { CARTON_PRINT_LABELS as P, CARTON_PRINT_LIMITS } from "@/constants/mobile";

import { useTryScan } from "@/hooks/use-try-scan";
import { ApiError } from "@/lib/api/error";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { getScanPreview } from "../carton-check-api";
import { cartonCheckErrorMessage } from "../carton-check-errors";
import { isTransientSend } from "../carton-print-retry";
import { scanCodeInputSchema } from "../scan-code-input";
import { scanPreviewLine } from "../scan-preview-text";

import type { CartonCheckSession } from "../carton-check-types";

/**
 * "Thử quét" (BE-1, XUAT3-KT): scan or type a code and read what it is, in one line — LPN or label, which carton and order,
 * latest or old, or unknown. NOTHING is written: no carton is checked, no label is verified (`GET tasks/{id}/scan-preview`).
 * The camera stays open for the next code. The field never takes the keyboard by itself (scanning.md).
 * Backend phải re-check (`fulfillment-packages:READ`).
 */
export function CartonScanCard({ session }: { session: CartonCheckSession }) {
  const scan = useTryScan(
    async (code) => {
      const parsed = scanCodeInputSchema.safeParse(code);
      if (!parsed.success)
        return { tone: "danger", message: parsed.error.issues[0]?.message ?? P.tryScan.unknown };
      return scanPreviewLine(await getScanPreview({ taskId: session.taskId, code: parsed.data }));
    },
    (error) =>
      error instanceof ApiError && !isTransientSend(error)
        ? cartonCheckErrorMessage(error, { starterName: session.startedByName })
        : P.tryScan.notSent,
  );
  return (
    <Card className="gap-[12px] p-[16px]">
      <Text weight="semibold">{P.tryScan.title}</Text>
      <ScanField
        label={P.tryScan.label}
        placeholder={P.tryScan.placeholder}
        hint={P.tryScan.hint}
        maxLength={CARTON_PRINT_LIMITS.scanCodeMax}
        cameraMode="continuous"
        pending={scan.pending}
        onSubmit={scan.scan}
        feedback={scan.feedback}
      />
    </Card>
  );
}
