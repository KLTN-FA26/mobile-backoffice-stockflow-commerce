import { useContext } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { MOBILE_LABELS } from "@/constants/mobile";

import { Card } from "@/components/shared/Card";
import { Text } from "@/components/ui";

import { LoginForm } from "./LoginForm";
import { ZONE_STRIPE_CLASS } from "./zone";

import type { Zone } from "./zone";

export type LoginScreenProps = {
  /** Runs once the session is established (token stored, /me loaded). */
  onSignedIn: () => void;
};

/** The three work zones, in the order of the tabs: the stripe the app's headers carry, in one strip. */
const WORK_ZONES: readonly Zone[] = ["inbound", "warehouse", "fulfillment"];

/**
 * The sign-in screen: the navy band of the app's headers with its name, the three zone colours the
 * worker will meet in the tabs, and the form on a white card that overlaps the band.
 */
export function LoginScreen({ onSignedIn }: LoginScreenProps) {
  const insets = useContext(SafeAreaInsetsContext);

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerClassName="flex-grow pb-[24px]"
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{ paddingTop: (insets?.top ?? 0) + 48 }}
          className="gap-[8px] bg-header-bg px-[16px] pb-[56px]"
        >
          <Text variant="meta" weight="medium" className="text-header-ink-secondary">
            {MOBILE_LABELS.appName}
          </Text>
          <Text
            variant="display"
            weight="bold"
            accessibilityRole="header"
            className="text-header-ink"
          >
            {MOBILE_LABELS.login.title}
          </Text>
          <View
            className="mt-[8px] flex-row gap-[4px]"
            importantForAccessibility="no-hide-descendants"
          >
            {WORK_ZONES.map((zone) => (
              <View
                key={zone}
                className={`h-[4px] w-[32px] rounded-full ${ZONE_STRIPE_CLASS[zone]}`}
              />
            ))}
          </View>
        </View>
        <Card className="mx-[16px] -mt-[32px] p-[16px]">
          <LoginForm onSignedIn={onSignedIn} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
