import { useRef, useState } from "react";

import type { TextInputInstance } from "react-native";

export type UseScanInputOptions = {
  /** Hands a raw code on (trim, normalize, skip empty); `true` when it went out. */
  deliver: (raw: string) => boolean;
  disabled: boolean;
};

/**
 * The typed side of a scan field, as the web's `useScanInput`: Enter sends the code and empties
 * the field, ✕ empties it. While disabled, Enter does nothing. The field never takes the focus by
 * itself (owner, 2026-11-30: not on mount, not coming back from disabled, not after another field's
 * scan) — only `focus`, when the worker picks "type instead" on the camera screen.
 */
export function useScanInput({ deliver, disabled }: UseScanInputOptions) {
  const inputRef = useRef<TextInputInstance>(null);
  const [value, setValue] = useState("");

  return {
    inputRef,
    value,
    onChangeText: setValue,
    submit: () => {
      if (!disabled && deliver(value)) setValue("");
    },
    clear: () => {
      setValue("");
      inputRef.current?.focus();
    },
    focus: () => {
      if (!disabled) inputRef.current?.focus();
    },
  };
}
