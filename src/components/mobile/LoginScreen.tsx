import { ShieldCheck } from "lucide-react-native";
import { View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { Text } from "@/components/ui";

import { GlassScreen } from "./GlassScreen";
import { LoginForm } from "./LoginForm";

const L = MOBILE_LABELS.login;
const NOTICE_ICON = 14;

export type LoginScreenProps = {
  /** Runs once the session is established (token stored, /me loaded). */
  onSignedIn: () => void;
};

/** The sign-in screen, as the web's glass login (`LoginShell`): the form, then the access notice. */
export function LoginScreen({ onSignedIn }: LoginScreenProps) {
  const colors = useThemeColors();

  return (
    <GlassScreen title={L.title}>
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
    </GlassScreen>
  );
}
