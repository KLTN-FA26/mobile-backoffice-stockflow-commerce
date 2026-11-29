import { ChevronLeft } from "lucide-react-native";
import { useContext } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { UI_LABELS } from "@/constants";

import { cn } from "@/lib/utils";

import { OfflineBanner } from "@/components/shared/OfflineBanner";
import { IconButton, Text } from "@/components/ui";

import { ZONE_STRIPE_CLASS } from "./zone";

import type { Zone } from "./zone";
import type { ReactNode } from "react";

export type ScreenHeaderProps = {
  /** The screen name, or the record code on a detail screen (N1: mobile has no breadcrumb). */
  title: string;
  /** JetBrains Mono, for a record code. */
  titleMono?: boolean;
  /** Shows the back button. */
  onBack?: () => void;
  /** Sits at the right of the title: a sort or scan button. */
  right?: ReactNode;
  /** The zone (tab) the screen belongs to: colours the stripe under the band. */
  zone?: Zone;
  /** A hub: the zone name set large, as the top of the tab. */
  large?: boolean;
};

const HEADER_HEIGHT = 52;
const LARGE_HEADER_HEIGHT = 64;

/**
 * The top bar of a screen: a navy band with back, title and an optional action, closed by a stripe
 * in the zone's colour. It takes the status-bar inset itself (the session banner, when shown, has
 * already taken it and passes 0 down). Under the bar it
 * holds the app's one offline banner, so every screen shows it in the same place and none mounts its own.
 */
export function ScreenHeader({
  title,
  titleMono = false,
  onBack,
  right,
  zone = "warehouse",
  large = false,
}: ScreenHeaderProps) {
  const insets = useContext(SafeAreaInsetsContext);

  return (
    <View>
      <View style={{ paddingTop: insets?.top ?? 0 }} className="bg-header-bg">
        <View
          style={{ minHeight: large ? LARGE_HEADER_HEIGHT : HEADER_HEIGHT }}
          className="flex-row items-center gap-[4px] px-[16px]"
        >
          {onBack === undefined ? null : (
            // The negative margin lines the chevron up with the screen edge.
            <IconButton
              icon={ChevronLeft}
              iconColor="header-ink"
              accessibilityLabel={UI_LABELS.shell.navBack}
              onPress={onBack}
              className="-ml-[12px]"
            />
          )}
          <Text
            variant={large ? "display" : "title"}
            weight={large ? "bold" : "semibold"}
            mono={titleMono}
            numberOfLines={1}
            accessibilityRole="header"
            className="min-w-0 flex-1 text-header-ink"
          >
            {title}
          </Text>
          {right}
        </View>
        <View className={cn("h-[3px]", ZONE_STRIPE_CLASS[zone])} />
      </View>
      <OfflineBanner />
    </View>
  );
}
