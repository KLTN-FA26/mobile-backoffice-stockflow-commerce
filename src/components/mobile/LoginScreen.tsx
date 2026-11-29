import { useContext } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { MOBILE_LABELS } from "@/constants/mobile";

import { Card } from "@/components/shared/Card";
import { Text } from "@/components/ui";

import { LoginForm } from "./LoginForm";

export type LoginScreenProps = {
  /** Runs once the session is established (token stored, /me loaded). */
  onSignedIn: () => void;
};

/**
 * The sign-in screen (`ui-style.md`): the app's name on the screen's one blue block, the form on a
 * white card under it, both on the mist background.
 */
export function LoginScreen({ onSignedIn }: LoginScreenProps) {
  const insets = useContext(SafeAreaInsetsContext);

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={{ paddingTop: (insets?.top ?? 0) + 24 }}
        contentContainerClassName="flex-grow gap-[16px] px-[16px] pb-[24px]"
        keyboardShouldPersistTaps="handled"
      >
        <View className="gap-[8px] rounded-xl bg-brand px-[24px] py-[32px]">
          <Text variant="meta" weight="medium" tone="inverse" className="opacity-80">
            {MOBILE_LABELS.appName}
          </Text>
          <Text variant="display" weight="bold" tone="inverse" accessibilityRole="header">
            {MOBILE_LABELS.login.title}
          </Text>
        </View>
        <Card className="p-[16px]">
          <LoginForm onSignedIn={onSignedIn} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
