import { View } from "react-native";

import { CYCLE_COUNT_LIMITS } from "@/constants/cycle-count";
import { CYCLE_COUNT_MOBILE_LABELS as CM } from "@/constants/mobile/inventory";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { useCycleCountScan } from "./use-cycle-count-scan";

import type { CycleCount } from "../cycle-count-types";

/**
 * The card in hand (station type): one scan field — two would fight for the scanner's focus — whose label follows the
 * step: the location first, then each carton's LPN. "Đổi vị trí" goes back to the location step.
 */
export function CycleCountScanCard({ count }: { count: CycleCount }) {
  const scan = useCycleCountScan(count);
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      {scan.location ? (
        <View className="flex-row items-center justify-between gap-[8px]">
          <Text tone="secondary" className="min-w-0 flex-1">
            {`${CM.currentLocation} `}
            <Text weight="semibold" mono>
              {scan.location}
            </Text>
          </Text>
          <Button
            size="sm"
            variant="secondary"
            label={CM.changeLocation}
            onPress={scan.changeLocation}
          />
        </View>
      ) : null}
      <ScanField
        // A new field per step: the scanner keeps focus on the step it is on
        key={scan.location ? "carton" : "location"}
        label={scan.location ? CM.scanCarton : CM.scanLocation}
        placeholder={scan.location ? CM.scanCarton : CM.scanLocation}
        hint={scan.location ? CM.scanCartonHint : CM.scanLocationHint}
        maxLength={scan.location ? CYCLE_COUNT_LIMITS.lpnLength : CYCLE_COUNT_LIMITS.locationLength}
        pending={scan.pending}
        feedback={scan.feedback}
        onSubmit={scan.onScan}
      />
    </Card>
  );
}
