import { useRef, useState } from "react";
import { View } from "react-native";

import {
  PICK_LINE_ERROR_MESSAGES,
  PICK_LINE_LABELS as L,
  PICK_LINE_LIMITS,
  SHORT_PICK_REASONS,
  TOAST_MESSAGES,
} from "@/constants";

import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { toast } from "@/components/shared/Toast";
import { Button, RadioGroup, Text } from "@/components/ui";

import { shortPickError } from "../pick-line-errors";
import { useReportShortPick } from "../pick-line-mutations";
import { shortPickInputSchema } from "../pick-line-schemas";
import { sameScannedCode } from "../pick-line-selectors";

import type { PickLine } from "../types";

const REASONS = SHORT_PICK_REASONS.map((value) => ({ value, label: L.shortReasons[value] }));
const danger = (message: string | undefined) =>
  message ? { tone: "danger" as const, message } : null;

/**
 * Report a whole carton short (docs 07 §4.4 step 9; web `ShortPickDialog`): scan the location (the staging area when the
 * carton is already there), pick the reason, send. On the screen, not in a sheet (a `ScanField` never sits in one).
 */
export type ShortPickPanelProps = {
  taskId: string;
  line: PickLine;
  /** Close the panel (after a report, or a line changed elsewhere). Mount with `key` on the expected location. */
  onDone: () => void;
  /** The report went through (the station clears its "Đã lấy dòng n"). */
  onReported?: () => void;
};

export function ShortPickPanel({ taskId, line, onDone, onReported }: ShortPickPanelProps) {
  const report = useReportShortPick();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const expected = line.stagedLocationCode ?? line.locationCode;
  const [location, setLocation] = useState("");
  const [reason, setReason] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const submit = () => {
    if (busy.current) return;
    const parsed = shortPickInputSchema.safeParse({ locationCode: location, reason });
    if (!parsed.success)
      return setError(parsed.error.issues[0]?.message ?? L.shortReasonPlaceholder);
    busy.current = true;
    setError(null);
    report.mutate(
      {
        taskId,
        lineId: line.lineId,
        values: parsed.data,
        idempotencyKey: attempt.keyFor({ lineId: line.lineId, ...parsed.data }),
      },
      {
        onSuccess: () => {
          attempt.reset();
          // The order goes on hold: say the carton was reported (web ShortPickDialog)
          toast.success(TOAST_MESSAGES.fulfillment.shortReported(line.sku, line.lpn));
          onReported?.();
          onDone();
        },
        onError: (failure) => {
          if (failure instanceof ApiError) attempt.settle(failure);
          else attempt.reset();
          const result = shortPickError(failure, line);
          if (result.stale) {
            toast.error(result.message);
            return onDone();
          }
          // A location the BE refuses is scanned again (web resets the field)
          if (result.field === "locationCode") setLocation("");
          setError(result.message);
        },
        onSettled: () => {
          busy.current = false;
        },
      },
    );
  };

  return (
    <View className="gap-[12px]">
      <Text weight="semibold">{L.shortTitle}</Text>
      <ScanField
        label={L.shortScanLocation}
        placeholder={L.scanLocationPlaceholder}
        hint={L.shortScanHint(expected)}
        maxLength={PICK_LINE_LIMITS.codeMax}
        onSubmit={(code) => {
          if (!sameScannedCode(code, expected))
            return setError(PICK_LINE_ERROR_MESSAGES.locationMismatch(expected));
          setError(null);
          setLocation(expected);
        }}
        feedback={
          location
            ? { tone: "positive", message: L.locationOk(location) }
            : danger(error ?? undefined)
        }
      />
      <RadioGroup
        options={REASONS}
        value={reason}
        onValueChange={setReason}
        accessibilityLabel={L.shortReason}
      />
      <Text variant="meta" tone="tertiary">
        {L.shortHint}
      </Text>
      {error && location ? (
        <Text variant="meta" tone="danger">
          {error}
        </Text>
      ) : null}
      <Button variant="danger" label={L.shortTitle} loading={report.isPending} onPress={submit} />
    </View>
  );
}
