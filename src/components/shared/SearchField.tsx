import { Search, SlidersHorizontal, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { CONTROL_HEIGHT } from "@/lib/tokens";
import { cn } from "@/lib/utils";

import { IconButton, Text, TextField } from "@/components/ui";

import type { ReactNode } from "react";

export type SearchFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  /** Also the field's accessibility label, unless `accessibilityLabel` says otherwise. */
  placeholder: string;
  accessibilityLabel?: string;
  /** The keyboard's search key. Typing alone already reports through `onChangeText`. */
  onSubmit?: () => void;
  /** After the clear button, e.g. a camera button for codes. */
  trailing?: ReactNode;
  /**
   * Opens the list's filters from a square button on the search row (owner, 2026-11-30: no row of
   * its own). Pair it with `FilterChips showButton={false}` for the chips of the filters on.
   */
  onOpenFilters?: () => void;
  /** Filters on, shown on the button when above zero. */
  activeFilterCount?: number;
};

/** The search box at the top of a list: 44px, magnifier on the left, clear button once it has text. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel,
  onSubmit,
  trailing,
  onOpenFilters,
  activeFilterCount = 0,
}: SearchFieldProps) {
  const colors = useThemeColors();
  const [focused, setFocused] = useState(false);

  const box = (
    <View
      style={{ height: CONTROL_HEIGHT.md }}
      className={cn(
        "flex-row items-center rounded-md border bg-bg-surface pl-[12px]",
        onOpenFilters && "flex-1",
        focused ? "border-brand" : "border-border-default",
      )}
    >
      <Search size={16} color={colors["dot-info"]} />
      <TextField
        accessibilityRole="search"
        accessibilityLabel={accessibilityLabel ?? placeholder}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={colors["ink-tertiary"]}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        className="h-full min-w-0 flex-1 px-[8px] font-sans text-[15px] text-ink-primary"
      />
      {value.length > 0 ? (
        // The box is 44px with a 1px border: the 42px inside, and a pixel of touch on each side.
        <IconButton
          icon={X}
          accessibilityLabel={MOBILE_LABELS.clearSearch}
          onPress={() => onChangeText("")}
          size={CONTROL_HEIGHT.md - 2}
          iconSize={16}
          iconColor="ink-secondary"
        />
      ) : null}
      {trailing}
    </View>
  );
  if (onOpenFilters === undefined) return box;

  return (
    <View className="flex-row items-center gap-[8px]">
      {box}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={MOBILE_LABELS.filter}
        accessibilityValue={activeFilterCount > 0 ? { text: String(activeFilterCount) } : undefined}
        onPress={onOpenFilters}
        style={{ width: CONTROL_HEIGHT.md, height: CONTROL_HEIGHT.md }}
        className={cn(
          "items-center justify-center rounded-md border bg-bg-surface active:bg-bg-subtle",
          activeFilterCount > 0 ? "border-brand" : "border-border-default",
        )}
      >
        <SlidersHorizontal
          size={18}
          color={colors[activeFilterCount > 0 ? "brand" : "ink-primary"]}
        />
        {activeFilterCount > 0 ? (
          <View className="absolute -right-[6px] -top-[6px] h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-[4px]">
            <Text variant="small" weight="semibold" tone="inverse" numeric>
              {activeFilterCount}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}
