import { CircleCheck, ScanLine } from "lucide-react-native";
import { ActivityIndicator, View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";

export const SCAN_MATCHED_TEST_ID = "scan-matched";
const CHIP_SIZE = 32;

/** The scan icon in a round brand chip, at the start of the scan bar. */
export function ScanChip() {
  const colors = useThemeColors();
  return (
    <View
      style={{ width: CHIP_SIZE, height: CHIP_SIZE }}
      className="items-center justify-center rounded-full bg-brand/10"
    >
      <ScanLine size={18} color={colors.brand} />
    </View>
  );
}

/** The previous code is still being handled. */
export function ScanPending() {
  const colors = useThemeColors();
  return (
    <ActivityIndicator
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={MOBILE_LABELS.processing}
      color={colors["ink-tertiary"]}
    />
  );
}

/** The last code matched: a green check on the bar (the banner under it says which). */
export function ScanMatched() {
  const colors = useThemeColors();
  return (
    <View testID={SCAN_MATCHED_TEST_ID} className="px-[4px]">
      <CircleCheck size={20} color={colors.positive} />
    </View>
  );
}
