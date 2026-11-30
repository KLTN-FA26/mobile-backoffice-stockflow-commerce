import { StatusBar } from "expo-status-bar";
import { vars } from "nativewind";
import { createContext, useContext, useEffect, useState } from "react";
import { AppState, Appearance, StyleSheet, View, useColorScheme } from "react-native";

import { useAppStore } from "@/lib/store/use-app-store";
import { themeChannels } from "@/lib/tokens";

import type { Scheme } from "@/lib/tokens";
import type { ReactNode } from "react";

const styles = StyleSheet.create({ root: { flex: 1 } });

// Built once: `vars()` returns an opaque style object that NativeWind resolves into variables for
// every descendant, so the same `bg-bg-base` class is right in light and dark.
const THEME_VARS: Record<Scheme, ReturnType<typeof vars>> = {
  light: vars(themeChannels.light),
  dark: vars(themeChannels.dark),
};

const isActive = (state: string | null | undefined) =>
  state !== "inactive" && state !== "background";

/**
 * The system scheme, held while the app is not active. iOS reports the other scheme for a moment when the app loses the
 * foreground (the camera permission prompt, the app switcher's snapshots in both appearances, "Mở Cài đặt"): following
 * it flashed the whole app light/dark and back. A real change made meanwhile is taken once the app is active again.
 */
function useSettledColorScheme() {
  const system = useColorScheme();
  const [active, setActive] = useState(() => isActive(AppState.currentState));
  const [settled, setSettled] = useState(system);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setActive(isActive(state)));
    return () => subscription.remove();
  }, []);

  if (active && settled !== system) setSettled(system);
  return active ? system : settled;
}

/** The scheme `ThemeProvider` settled on, so every reader agrees and only the provider listens to `AppState`. */
const SchemeContext = createContext<Scheme | null>(null);

const resolve = (theme: string, system: string | null | undefined): Scheme =>
  theme === "system" ? (system === "dark" ? "dark" : "light") : theme === "dark" ? "dark" : "light";

/**
 * The scheme in effect: the user's choice, or the system's when the choice is "system". An explicit
 * choice is used straight away rather than waiting for the native appearance to echo it back. Under
 * `ThemeProvider` it is the provider's (held while the app is not active); outside one, read directly.
 */
export function useResolvedScheme(): Scheme {
  const provided = useContext(SchemeContext);
  const theme = useAppStore((state) => state.theme);
  const system = useColorScheme();
  return provided ?? resolve(theme, system);
}

/** Applies the token variables of the resolved scheme to the whole tree. Mount it once, at the root. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useAppStore((state) => state.theme);
  const scheme = resolve(theme, useSettledColorScheme());

  // Native pickers, alerts and the keyboard follow the same appearance as the app.
  useEffect(() => {
    Appearance.setColorScheme(theme === "system" ? "unspecified" : theme);
  }, [theme]);

  return (
    <View style={[styles.root, THEME_VARS[scheme]]}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <SchemeContext.Provider value={scheme}>{children}</SchemeContext.Provider>
    </View>
  );
}
