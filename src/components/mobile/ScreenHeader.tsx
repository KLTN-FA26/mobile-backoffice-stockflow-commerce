import { ChevronLeft } from "lucide-react-native";
import { useContext } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { UI_LABELS } from "@/constants";

import { SHADOW_SM } from "@/lib/tokens";

import { OfflineBanner } from "@/components/shared/OfflineBanner";
import { IconButton, Text } from "@/components/ui";

import type { ReactNode } from "react";

export type ScreenHeaderProps = {
  /** The screen name, or the record code on a detail screen (N1: mobile has no breadcrumb). */
  title: string;
  /** JetBrains Mono, for a record code. */
  titleMono?: boolean;
  /** Shows the back button. */
  onBack?: () => void;
  /** Sits at the right of the title: a sort or scan button (an `IconButton`). */
  right?: ReactNode;
  /** A hub or the account tab: the title set large on the left, no back button. */
  large?: boolean;
};

const HEADER_HEIGHT = 56;
const LARGE_HEADER_HEIGHT = 64;
const ROUND_BUTTON = 40;

/** A side slot of the bar: a round white button with the card shadow, or the same width empty. */
function Side({ children }: { children?: ReactNode }) {
  if (children === undefined || children === null) {
    return <View style={{ width: ROUND_BUTTON }} />;
  }
  return (
    <View style={SHADOW_SM} className="rounded-full bg-bg-surface">
      {children}
    </View>
  );
}

/**
 * The top bar of a screen (`ui-style.md` §3): on the mist background, no band of colour. A hub sets
 * its name large on the left; a screen below it centres its title between round back and action
 * buttons. It takes the status-bar inset itself (the session banner, when shown, has already taken
 * it and passes 0 down). Under the bar it holds the app's one offline banner, so every screen shows
 * it in the same place and none mounts its own.
 */
export function ScreenHeader({
  title,
  titleMono = false,
  onBack,
  right,
  large = false,
}: ScreenHeaderProps) {
  const insets = useContext(SafeAreaInsetsContext);

  return (
    <View style={{ paddingTop: insets?.top ?? 0 }} className="bg-bg-base">
      {large ? (
        <View
          style={{ minHeight: LARGE_HEADER_HEIGHT }}
          className="flex-row items-center px-[16px]"
        >
          <Text
            variant="display"
            weight="bold"
            numberOfLines={1}
            accessibilityRole="header"
            className="min-w-0 flex-1 text-[24px] leading-[30px]"
          >
            {title}
          </Text>
          {right}
        </View>
      ) : (
        <View
          style={{ minHeight: HEADER_HEIGHT }}
          className="flex-row items-center gap-[12px] px-[16px]"
        >
          <Side>
            {onBack === undefined ? null : (
              <IconButton
                icon={ChevronLeft}
                size={ROUND_BUTTON}
                accessibilityLabel={UI_LABELS.shell.navBack}
                onPress={onBack}
                className="rounded-full"
              />
            )}
          </Side>
          <Text
            variant="title"
            mono={titleMono}
            numberOfLines={1}
            accessibilityRole="header"
            className="min-w-0 flex-1 text-center"
          >
            {title}
          </Text>
          <Side>{right}</Side>
        </View>
      )}
      <OfflineBanner />
    </View>
  );
}
