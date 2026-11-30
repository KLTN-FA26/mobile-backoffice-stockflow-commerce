import { Eye, EyeOff } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { IconButton, INPUT_HEIGHT, Input } from "@/components/ui";

import type { InputProps } from "@/components/ui";

const ICON_SIZE = 18;

export type PasswordFieldProps = Omit<
  InputProps,
  "label" | "secureTextEntry" | "className" | "trailing"
>;

/**
 * The password input with its show-password eye inside the field, at the right edge (owner,
 * 2026-11-30: one control, as on the web login). The text stops before the eye.
 */
export function PasswordField(props: PasswordFieldProps) {
  const [shown, setShown] = useState(false);

  return (
    <Input
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="current-password"
      textContentType="password"
      {...props}
      label={MOBILE_LABELS.login.password}
      secureTextEntry={!shown}
      style={{ paddingRight: INPUT_HEIGHT }}
      // Laid over the field's right edge on its row, so it stays level when an error shows under it.
      trailing={
        <View style={{ position: "absolute", right: 0, top: 0 }}>
          <IconButton
            variant="ghost"
            icon={shown ? EyeOff : Eye}
            iconSize={ICON_SIZE}
            iconColor="ink-secondary"
            size={INPUT_HEIGHT}
            accessibilityLabel={MOBILE_LABELS.login.showPassword}
            checked={shown}
            onPress={() => setShown((value) => !value)}
          />
        </View>
      }
    />
  );
}
