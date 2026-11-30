import { Search, SlidersHorizontal, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { CONTROL_HEIGHT, SHADOW_SM } from "@/lib/tokens";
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

export const SEARCH_BOX_TEST_ID = "search-box";

/**
 * The search box at the top of a list (owner, 2026-11-30, reference shot): a borderless white box on a
 * soft shadow, a dark magnifier, a clear button once it has text; the filter button beside it is solid
 * brand blue with a white icon.
 */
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
      testID={SEARCH_BOX_TEST_ID}
      style={[{ height: CONTROL_HEIGHT.lg }, SHADOW_SM]}
      className={cn(
        "flex-row items-center rounded-lg border bg-bg-surface pl-[16px]",
        onOpenFilters && "flex-1",
        // No border at rest (shadow only); the brand ring shows where typing goes.
        focused ? "border-brand" : "border-transparent",
      )}
    >
      <Search size={18} color={colors["ink-primary"]} />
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
        // The box has a 1px (transparent) border: the button fills what is inside.
        <IconButton
          icon={X}
          accessibilityLabel={MOBILE_LABELS.clearSearch}
          onPress={() => onChangeText("")}
          size={CONTROL_HEIGHT.lg - 2}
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
        style={[{ width: CONTROL_HEIGHT.lg, height: CONTROL_HEIGHT.lg }, SHADOW_SM]}
        className="items-center justify-center rounded-lg bg-brand active:opacity-80"
      >
        <SlidersHorizontal size={20} color={colors["ink-inverse"]} />
        {activeFilterCount > 0 ? (
          <View className="absolute -right-[6px] -top-[6px] h-[20px] min-w-[20px] items-center justify-center rounded-full border-2 border-brand bg-bg-surface px-[4px]">
            <Text variant="small" weight="semibold" numeric className="text-brand">
              {activeFilterCount}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}
