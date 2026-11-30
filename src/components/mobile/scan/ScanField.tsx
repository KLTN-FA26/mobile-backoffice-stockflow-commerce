import { X } from "lucide-react-native";
import { useImperativeHandle, useState } from "react";
import { View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { SHADOW_SM } from "@/lib/tokens";
import { cn } from "@/lib/utils";

import { FieldFrame, IconButton, TextField } from "@/components/ui";

import { ScanChip, ScanMatched, ScanPending } from "./ScanBarParts";
import { ScanCameraButton } from "./ScanCameraButton";
import { ScanFeedbackBanner } from "./ScanFeedbackBanner";
import { useScanField } from "./use-scan-field";
import { useWarnInSheet } from "./use-warn-in-sheet";

import type { ScanFeedback } from "./scan-bus";
import type { ScanMode } from "./use-scan-camera";
import type { Ref } from "react";

/** Moves the keyboard to this field: a station hands over from the first code of a pair to the second (as the web). */
export type ScanFieldHandle = { focus: () => void };

export type { ScanMode } from "./use-scan-camera";

export type ScanFieldProps = {
  /** Above the field, its accessibility label and the camera screen's title. */
  label: string;
  /** The label is said by what surrounds the field (a numbered step): read aloud, not shown. */
  labelHidden?: boolean;
  placeholder: string;
  /** A trimmed, normalized, non-empty code, typed or read by the camera. */
  onSubmit: (code: string) => void;
  /** Applied after `trim()`, e.g. upper-case. */
  normalize?: (code: string) => string;
  /** `single` (default): one code, then the camera closes; `continuous`: stays open (stations). */
  cameraMode?: ScanMode;
  /** Locks the field: no typing, Enter or camera, and codes from a camera still open are dropped. */
  disabled?: boolean;
  /**
   * The previous code is still being handled: a spinner only. Enter and the camera keep working, as
   * on the web: a scanner keeps sending codes, and the station queues and dedupes them.
   */
  pending?: boolean;
  /** The longest code the field takes (web `maxLength`). */
  maxLength?: number;
  /** Under the field while there is no scan result: the result takes its place, as on the web. */
  hint?: string;
  /** Shown under the field and, while a continuous camera is open, over the camera. */
  feedback?: ScanFeedback | null;
  autoFocus?: boolean;
  ref?: Ref<ScanFieldHandle>;
};

export const SCAN_BAR_TEST_ID = "scan-bar";
const BAR_HEIGHT = 56;
const FEEDBACK_BORDER = { positive: "border-positive", danger: "border-danger" } as const;
const { scan } = MOBILE_LABELS;

/**
 * Where every code is entered (location, SKU, package, LPN…): typed with Enter, or by camera. The
 * stations' main control (owner, 2026-11-30): a raised white bar, no border at rest, the camera a
 * solid brand square inside it; a matched code turns the bar green with a check.
 */
export function ScanField({
  label,
  labelHidden = false,
  placeholder,
  onSubmit,
  normalize,
  cameraMode = "single",
  disabled = false,
  pending = false,
  maxLength,
  hint,
  feedback = null,
  autoFocus = false,
  ref,
}: ScanFieldProps) {
  const colors = useThemeColors();
  const [focused, setFocused] = useState(false);
  useWarnInSheet();

  const { inputRef, value, onChangeText, submit, clear, focus, openCamera } = useScanField({
    label,
    onSubmit,
    normalize,
    cameraMode,
    disabled,
    feedback,
  });
  useImperativeHandle(ref, () => ({ focus }), [focus]);

  const idleBorder = focused ? "border-brand" : "border-transparent";
  const border = feedback ? FEEDBACK_BORDER[feedback.tone] : idleBorder;

  return (
    <FieldFrame label={labelHidden ? undefined : label} hint={feedback ? undefined : hint}>
      <View
        testID={SCAN_BAR_TEST_ID}
        style={[{ height: BAR_HEIGHT }, SHADOW_SM]}
        className={cn(
          "flex-row items-center gap-[4px] rounded-lg border-[1.5px] bg-bg-surface pl-[8px] pr-[6px]",
          border,
          disabled && "opacity-50",
        )}
      >
        <ScanChip />
        <TextField
          ref={inputRef}
          accessibilityLabel={label}
          accessibilityHint={scan.typeHint}
          accessibilityState={{ disabled, busy: pending }}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={submit}
          maxLength={maxLength}
          // Enter keeps the keyboard and the focus: the next code follows straight away.
          submitBehavior="submit"
          returnKeyType="done"
          placeholder={placeholder}
          placeholderTextColor={colors["ink-tertiary"]}
          editable={!disabled}
          autoFocus={autoFocus}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="h-full min-w-0 flex-1 px-[6px] font-mono text-[16px] text-ink-primary"
        />
        {pending ? <ScanPending /> : null}
        {feedback?.tone === "positive" && value.length === 0 ? <ScanMatched /> : null}
        {value.length > 0 && !disabled ? (
          <IconButton
            icon={X}
            accessibilityLabel={scan.clear}
            onPress={clear}
            iconColor="ink-secondary"
          />
        ) : null}
        <ScanCameraButton onPress={openCamera} disabled={disabled} />
      </View>
      {feedback ? <ScanFeedbackBanner feedback={feedback} /> : null}
    </FieldFrame>
  );
}
