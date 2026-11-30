import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

const isTextTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

/**
 * Whether the worker is typing (owner, 2026-11-30: the action bar steps aside meanwhile): the
 * on-screen keyboard is up on a phone; on the web (no keyboard events) a text field has the focus.
 */
export function useIsTyping(): boolean {
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (Platform.OS === "web") {
      const onFocusIn = (event: FocusEvent) => setTyping(isTextTarget(event.target));
      const onFocusOut = () => setTyping(false);
      document.addEventListener("focusin", onFocusIn);
      document.addEventListener("focusout", onFocusOut);
      return () => {
        document.removeEventListener("focusin", onFocusIn);
        document.removeEventListener("focusout", onFocusOut);
      };
    }
    const shown = Keyboard.addListener("keyboardDidShow", () => setTyping(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return typing;
}
