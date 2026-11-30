import { Camera } from "lucide-react-native";
import { Pressable } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { CONTROL_HEIGHT } from "@/lib/tokens";
import { cn } from "@/lib/utils";

export type ScanCameraButtonProps = { onPress: () => void; disabled: boolean };

/**
 * The camera button inside the scan bar (owner, 2026-11-30): a solid brand square with a white
 * camera — the second way in after a hardware scanner, always one thumb away.
 */
export function ScanCameraButton({ onPress, disabled }: ScanCameraButtonProps) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={MOBILE_LABELS.scan.openCamera}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ width: CONTROL_HEIGHT.md, height: CONTROL_HEIGHT.md }}
      className={cn(
        "items-center justify-center rounded-md bg-brand active:opacity-80",
        disabled && "opacity-50",
      )}
    >
      <Camera size={20} color={colors["ink-inverse"]} />
    </Pressable>
  );
}
