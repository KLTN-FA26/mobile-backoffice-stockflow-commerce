import { useContext } from "react";
import { Image, ScrollView, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { SHADOW_GLASS } from "@/lib/tokens";

import { Text } from "@/components/ui";

import logo from "../../../assets/brand/logo.png";

import { GlassBackdrop } from "./GlassBackdrop";
import { KeyboardScreen } from "./KeyboardScreen";

import type { ReactNode } from "react";

const LOGO_SIZE = 56;

export type GlassScreenProps = {
  /** The panel's heading, under the brand row. */
  title: string;
  children: ReactNode;
};

/**
 * A screen outside the work area — sign-in, the working-warehouse picker — as the web's glass login
 * (`LoginShell`, `ui-style.md` sign-in exception): the dotted, blurred backdrop and one translucent
 * glass panel with the web's brand logo (`assets/brand/logo.png`) and the app's name on top.
 */
export function GlassScreen({ title, children }: GlassScreenProps) {
  const insets = useContext(SafeAreaInsetsContext);
  const colors = useThemeColors();

  return (
    <KeyboardScreen style={{ backgroundColor: colors["bg-base"] }}>
      <GlassBackdrop />
      <ScrollView
        contentContainerStyle={{
          paddingTop: (insets?.top ?? 0) + 24,
          paddingBottom: (insets?.bottom ?? 0) + 24,
        }}
        contentContainerClassName="flex-grow justify-center px-[16px]"
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={SHADOW_GLASS}
          className="gap-[20px] rounded-xl border border-bg-surface/70 bg-bg-surface/60 p-[24px]"
        >
          <View className="flex-row items-center gap-[12px]">
            <Image
              source={logo}
              accessible
              accessibilityRole="image"
              accessibilityLabel={MOBILE_LABELS.appName}
              style={{ width: LOGO_SIZE, height: LOGO_SIZE }}
              resizeMode="contain"
            />
            <Text weight="semibold" className="flex-1">
              {MOBILE_LABELS.appName}
            </Text>
          </View>
          <Text variant="display" weight="bold" accessibilityRole="header">
            {title}
          </Text>
          {children}
        </View>
      </ScrollView>
    </KeyboardScreen>
  );
}
