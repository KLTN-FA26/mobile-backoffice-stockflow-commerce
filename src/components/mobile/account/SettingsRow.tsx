import { ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { SHADOW_GLASS } from "@/lib/tokens";

import { Text } from "@/components/ui";

import { GLASS_CARD_CLASS } from "../GlassPane";

import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import type { AccessibilityState } from "react-native";

export const SETTINGS_ROW_TEST_ID = "settings-row";

const CHIP_SIZE = 40;
const ICON_SIZE = 18;
const ROW_MIN_HEIGHT = 64;
const CARD_CLASS = `min-h-[64px] flex-row items-center gap-[12px] rounded-lg px-[16px] py-[10px] ${GLASS_CARD_CLASS}`;

type IconChipProps = { icon: LucideIcon };

function IconChip({ icon: Icon }: IconChipProps) {
  const colors = useThemeColors();
  return (
    <View
      style={{ width: CHIP_SIZE, height: CHIP_SIZE }}
      className="items-center justify-center rounded-full bg-bg-muted"
    >
      <Icon size={ICON_SIZE} color={colors["ink-primary"]} />
    </View>
  );
}

export type SettingsRowProps = {
  icon: LucideIcon;
  /** With `onPress`: a tappable row with a title, a second line and a chevron. */
  title?: string;
  subtitle?: string;
  onPress?: () => void;
  accessibilityValue?: { text: string };
  accessibilityState?: AccessibilityState;
  disabled?: boolean;
  /** Without `onPress`: the row's own control after the chip (a `Switch` carries its own label). */
  children?: ReactNode;
};

/**
 * One settings row (owner, 2026-11-30, reference shot): its own white card on a soft shadow, a round
 * icon chip, then a bold title over a grey second line and a chevron — or the row's control.
 */
export function SettingsRow({
  icon,
  title,
  subtitle,
  onPress,
  accessibilityValue,
  accessibilityState,
  disabled = false,
  children,
}: SettingsRowProps) {
  const colors = useThemeColors();

  if (onPress === undefined) {
    return (
      <View testID={SETTINGS_ROW_TEST_ID} style={SHADOW_GLASS} className={CARD_CLASS}>
        <IconChip icon={icon} />
        <View className="min-w-0 flex-1">{children}</View>
      </View>
    );
  }

  return (
    <Pressable
      testID={SETTINGS_ROW_TEST_ID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityValue={accessibilityValue}
      accessibilityState={{ ...accessibilityState, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[{ minHeight: ROW_MIN_HEIGHT }, SHADOW_GLASS]}
      className={`${CARD_CLASS} active:bg-bg-subtle`}
    >
      <IconChip icon={icon} />
      <View className="min-w-0 flex-1 gap-[2px]">
        <Text weight="semibold">{title}</Text>
        {subtitle ? (
          <Text variant="meta" tone="tertiary" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <ChevronRight size={ICON_SIZE} color={colors["ink-tertiary"]} />
    </Pressable>
  );
}

/** A titled group of settings rows (15 semibold, no caps — `ui-style.md` §5). */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-[12px]">
      <Text weight="semibold" accessibilityRole="header" className="pt-[8px]">
        {title}
      </Text>
      {children}
    </View>
  );
}
