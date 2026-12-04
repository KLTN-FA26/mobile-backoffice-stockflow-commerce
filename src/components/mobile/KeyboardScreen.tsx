import { KeyboardAvoidingView, Platform, StyleSheet } from "react-native";

import type { KeyboardAvoidingViewProps } from "react-native";

const FILL = StyleSheet.create({ screen: { flex: 1 } }).screen;

/**
 * The root of a screen with inputs: it ends where the keyboard begins (iOS pads the bottom, Android shrinks the view), so an input low on the screen is
 * never covered. Android needs `behavior="height"` — with edge-to-edge (Expo 58) the window itself is no
 * longer resized when the keyboard opens (checked on the emulator: window frame stays full height while the
 * IME inset is 883 px), and `undefined` left the keyboard over the lower half of the form.
 *
 * Takes **no `className`**: NativeWind's `flex-1` class overrides the `height` `KeyboardAvoidingView` sets
 * while the keyboard is up, and the view then does not shrink at all (verified on the emulator). Size it with
 * `style` (it fills its parent by default).
 */
export function KeyboardScreen({
  style,
  ...props
}: Omit<KeyboardAvoidingViewProps, "behavior"> & { className?: never }) {
  return (
    <KeyboardAvoidingView
      {...props}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={[FILL, style]}
    />
  );
}
