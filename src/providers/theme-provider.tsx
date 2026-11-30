import { StatusBar } from "expo-status-bar";
import { vars } from "nativewind";
import { useEffect } from "react";
import { Appearance, StyleSheet, View } from "react-native";

import { themeChannels } from "@/lib/tokens";

import type { Scheme } from "@/lib/tokens";
import type { ReactNode } from "react";

const styles = StyleSheet.create({ root: { flex: 1 } });

/**
 * Light theme only (owner, 2026-11-30): the app is designed and checked in light. The dark tokens stay in
 * `tokens.ts`; the stored `theme` preference and the system scheme are ignored.
 */
const SCHEME: Scheme = "light";

// Built once: `vars()` returns an opaque style object that NativeWind resolves into variables for
// every descendant.
const THEME_VARS = vars(themeChannels[SCHEME]);

/** The scheme in effect: always light. Kept as a hook so readers (`useThemeColors`) need not change. */
export function useResolvedScheme(): Scheme {
  return SCHEME;
}

/** Applies the light token variables to the whole tree. Mount it once, at the root. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  // Native pickers, alerts and the keyboard stay light too (absent on web).
  useEffect(() => {
    Appearance.setColorScheme?.(SCHEME);
  }, []);

  return (
    <View style={[styles.root, THEME_VARS]}>
      <StatusBar style="dark" />
      {children}
    </View>
  );
}
