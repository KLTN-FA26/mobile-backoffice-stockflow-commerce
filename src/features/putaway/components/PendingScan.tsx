import { View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { Button, Text } from "@/components/ui";

export type PendingScanProps = { code: string; onResend: () => void; onSkip: () => void };

/** A code that failed in transit: send it again or skip it, the queue waits (scanning.md). */
export function PendingScan({ code, onResend, onSkip }: PendingScanProps) {
  return (
    <View
      accessible
      accessibilityRole="alert"
      className="gap-[8px] rounded-md bg-warning/10 p-[12px]"
    >
      <Text variant="meta">{MOBILE_LABELS.scan.pendingCode(code)}</Text>
      <View className="flex-row gap-[8px]">
        <Button size="sm" label={MOBILE_LABELS.scan.resend} onPress={onResend} className="flex-1" />
        <Button size="sm" variant="secondary" label={MOBILE_LABELS.scan.skip} onPress={onSkip} />
      </View>
    </View>
  );
}
