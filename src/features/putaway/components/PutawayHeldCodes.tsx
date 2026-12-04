import { Check } from "lucide-react-native";
import { View } from "react-native";

import { PUTAWAY_SCAN_LABELS as S } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { Text } from "@/components/ui";

import type { PutawayHeld } from "../putaway-scan";

export const HELD_CODE_TEST_ID = "putaway-held-code";

function Held({ label, code }: { label: string; code: string }) {
  const colors = useThemeColors();
  return (
    <View
      testID={HELD_CODE_TEST_ID}
      accessible
      accessibilityLabel={`${label} ${code}`}
      className="flex-row items-center gap-[8px]"
    >
      <View className="h-[24px] w-[24px] items-center justify-center rounded-full bg-positive">
        <Check size={14} color={colors["ink-inverse"]} />
      </View>
      <Text variant="meta" tone="secondary">
        {label}
      </Text>
      <Text mono weight="semibold" numberOfLines={1} className="min-w-0 shrink text-positive">
        {code}
      </Text>
    </View>
  );
}

/**
 * The codes already taken of the pair (carton LPN, bin), ticked green under the one scan input — the worker sees at a
 * glance which one is still missing. Nothing for a code not yet scanned (the hint under the input says what is next).
 */
export function PutawayHeldCodes({ held }: { held: PutawayHeld }) {
  if (!held.lpn && !held.locationCode) return null;
  return (
    <View className="gap-[6px]">
      {held.lpn ? <Held label={S.held.lpn} code={held.lpn} /> : null}
      {held.locationCode ? <Held label={S.held.location} code={held.locationCode} /> : null}
    </View>
  );
}
