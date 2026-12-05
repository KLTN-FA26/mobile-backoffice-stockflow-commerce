import { View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { Text } from "@/components/ui";

import type { ScanTiming } from "./use-scan-timing";

const { scan } = MOBILE_LABELS;

/** Seconds with two decimals and a decimal comma, as Vietnamese writes them. */
const seconds = (ms: number) => (ms / 1000).toFixed(2).replace(".", ",");

/** The last scan timing over the top of the camera picture (test builds only, see `use-scan-timing`). */
export function ScanTimingBadge({ timing }: { timing: ScanTiming }) {
  const text =
    timing.from === "ready"
      ? scan.timingFromReady(seconds(timing.ms), timing.skipped)
      : scan.timingFromScan(seconds(timing.ms), timing.skipped);

  return (
    <View
      pointerEvents="none"
      className="absolute inset-x-[16px] top-[12px] items-center"
      testID="scan-timing"
    >
      <View className="rounded-[8px] bg-header-bg px-[12px] py-[6px]">
        <Text variant="small" className="text-header-ink">
          {text}
        </Text>
      </View>
    </View>
  );
}
