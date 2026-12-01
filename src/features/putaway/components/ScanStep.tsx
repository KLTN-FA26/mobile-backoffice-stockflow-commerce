import { Check } from "lucide-react-native";
import { View } from "react-native";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { cn } from "@/lib/utils";

import { Text } from "@/components/ui";

import type { ReactNode } from "react";

export const STEP_DONE_TEST_ID = "scan-step-done";
export const stepTestId = (step: number) => `scan-step-${String(step)}`;
const BADGE_SIZE = 28;

export type ScanStepProps = {
  step: number;
  title: string;
  /** The code taken at this step: ticks the step off and shows it. */
  done?: string;
  children: ReactNode;
};

/**
 * One step of a scan sequence (owner, 2026-11-30: LPN, then bin — a real order, so numbered): the
 * number in a round badge, green with a tick once the step has its code, then the scan bar.
 */
export function ScanStep({ step, title, done, children }: ScanStepProps) {
  const colors = useThemeColors();
  return (
    <View testID={stepTestId(step)} className="gap-[10px]">
      <View className="flex-row items-center gap-[10px]">
        <View
          style={{ width: BADGE_SIZE, height: BADGE_SIZE }}
          className={cn(
            "items-center justify-center rounded-full",
            done ? "bg-positive" : "bg-brand",
          )}
        >
          {done ? (
            <View testID={STEP_DONE_TEST_ID}>
              <Check size={16} color={colors["ink-inverse"]} />
            </View>
          ) : (
            <Text variant="meta" weight="bold" tone="inverse" numeric>
              {String(step)}
            </Text>
          )}
        </View>
        <Text weight="semibold" className="min-w-0 flex-1">
          {title}
        </Text>
        {done ? (
          <Text mono weight="semibold" numberOfLines={1} className="shrink text-positive">
            {done}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}
