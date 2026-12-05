import { CARTON_PRINT_LABELS as P, CARTON_PRINT_LIMITS } from "@/constants/mobile";

import { useTryScan } from "@/hooks/use-try-scan";
import { ApiError } from "@/lib/api/error";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { getLoadScanPreview } from "../api";
import { isTransientError, shippingErrorMessage } from "../errors";
import { loadScanPreviewLine } from "../scan-preview-text";

import type { Load } from "../types";

/**
 * "Thử quét" on the load (BE-2, XUAT3-BG): scan or type a code and read what it is, in one line — label (which version, latest or
 * old), a carton of another vehicle, an LPN, or unknown. NOTHING is written: no parcel is loaded (`GET loads/{id}/scan-preview`).
 * The camera stays open for the next code; the field never takes the keyboard by itself. Backend phải re-check
 * (`fulfillment-shipments:READ`).
 */
export function LoadScanCard({ load }: { load: Load }) {
  const scan = useTryScan(
    async (raw) => {
      const code = raw.trim();
      if (code.length === 0 || code.length > CARTON_PRINT_LIMITS.scanCodeMax) {
        return {
          tone: "danger",
          message: code.length === 0 ? P.tryScan.required : P.tryScan.tooLong,
        };
      }
      return loadScanPreviewLine(
        await getLoadScanPreview({ loadId: load.loadId, code }),
        load.code,
      );
    },
    (error) =>
      error instanceof ApiError && !isTransientError(error)
        ? shippingErrorMessage(error)
        : P.tryScan.notSent,
  );
  return (
    <Card className="gap-[12px] p-[16px]">
      <Text weight="semibold">{P.tryScan.title}</Text>
      <ScanField
        label={P.tryScan.label}
        placeholder={P.tryScan.placeholderLoad}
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
