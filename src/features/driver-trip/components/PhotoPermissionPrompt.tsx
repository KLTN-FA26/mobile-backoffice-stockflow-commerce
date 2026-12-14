import { CameraOff } from "lucide-react-native";
import { Linking, View } from "react-native";

import { PHOTO_LABELS as P } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { Button, Text } from "@/components/ui";

const ICON_SIZE = 32;

/** Nothing more to do when the system will not show its dialog or Settings: the prompt stays. */
function attempt(action: () => Promise<unknown>) {
  action().catch((error: unknown) => {
    if (__DEV__) console.warn("Camera permission", error);
  });
}

/** The photo camera without camera access: ask for it, or send to Settings ("Chọn file" still works). */
export function PhotoPermissionPrompt({
  canAskAgain,
  onRequest,
}: {
  canAskAgain: boolean;
  onRequest: () => Promise<unknown>;
}) {
  const colors = useThemeColors();
  return (
    <View className="flex-1 justify-center gap-[24px] p-[24px]">
      <View className="items-center gap-[8px]">
        <CameraOff size={ICON_SIZE} color={colors["ink-tertiary"]} />
        <Text variant="title" className="text-center">
          {P.permissionTitle}
        </Text>
        {canAskAgain ? null : (
          <Text tone="secondary" className="text-center">
            {P.permissionDenied}
          </Text>
        )}
      </View>
      <Button
        label={canAskAgain ? P.allowCamera : P.openSettings}
        size="lg"
        onPress={() => attempt(canAskAgain ? onRequest : () => Linking.openSettings())}
      />
    </View>
  );
}
