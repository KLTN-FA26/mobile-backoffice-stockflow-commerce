import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";
import { CARTON_PAIR_LABELS } from "@/constants/mobile";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { loadedLabelCodes } from "../selectors";

import { RejectedScans, useRejectedScans, withoutLoaded } from "./RejectedScans";
import { useLoadScan } from "./use-load-scan";

import type { Load } from "../types";

const S = UI_LABELS.shipping.scan;
const upper = (code: string) => code.toUpperCase();

/**
 * Scan parcels onto the truck (LOADING, web `LoadScanSection`): the field stays for the next parcel, the failed
 * codes stay listed under it. The camera reads one code per opening, as on the other stations.
 */
export function LoadScanCard({ load }: { load: Load }) {
  const rejected = useRejectedScans(load.loadId);
  const scan = useLoadScan(load.loadId, rejected.add);
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{CARTON_PAIR_LABELS.load.scanLabel}</Text>
      <ScanField
        label={CARTON_PAIR_LABELS.load.scanLabel}
        labelHidden
        placeholder={S.placeholder}
        hint={CARTON_PAIR_LABELS.load.scanHint}
        normalize={upper}
        maxLength={SHIPPING_LIMITS.scanCodeMax}
        onSubmit={scan.onScan}
        pending={scan.pending}
        feedback={scan.feedback}
      />
      <RejectedScans
        items={withoutLoaded(rejected.items, loadedLabelCodes(load))}
        onClear={rejected.clear}
      />
    </Card>
  );
}
