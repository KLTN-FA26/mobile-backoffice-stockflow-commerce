import { ShieldCheck } from "lucide-react-native";
import { useContext } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { SHADOW_SM } from "@/lib/tokens";

import { Text } from "@/components/ui";

import logo from "../../../assets/brand/logo.png";

import { GlassBackdrop } from "./GlassBackdrop";
import { LoginForm } from "./LoginForm";

const L = MOBILE_LABELS.login;
const LOGO_SIZE = 56;
const NOTICE_ICON = 14;

export type LoginScreenProps = {
  /** Runs once the session is established (token stored, /me loaded). */
  onSignedIn: () => void;
};

/**
 * The sign-in screen, as the web's glass login (`LoginShell`, `ui-style.md` sign-in exception): a
 * dotted, blurred backdrop and the form on a translucent glass panel, with the brand logo of the
 * web (`assets/brand/logo.png`).
 */
export function LoginScreen({ onSignedIn }: LoginScreenProps) {
  const insets = useContext(SafeAreaInsetsContext);
  const colors = useThemeColors();

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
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
          style={SHADOW_SM}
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
            {L.title}
          </Text>
          <LoginForm onSignedIn={onSignedIn} />
          <View className="flex-row items-center justify-between gap-[12px] border-t border-border-default/70 pt-[16px]">
            <View className="flex-1 flex-row items-center gap-[6px]">
              <ShieldCheck size={NOTICE_ICON} color={colors.positive} />
              <Text variant="meta" tone="secondary" className="flex-1">
                {L.footerNotice}
              </Text>
            </View>
            <Text variant="meta" tone="secondary">
              {L.copyright(new Date().getFullYear())}
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
