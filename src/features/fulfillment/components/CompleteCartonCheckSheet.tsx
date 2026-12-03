import { useState } from "react";
import { View } from "react-native";

import { CARTON_CHECK_LIMITS, UI_LABELS } from "@/constants";
import { CARTON_PAIR_LABELS } from "@/constants/mobile";

import { formatMoney } from "@/lib/format";

import { Button, RadioGroup, Sheet, Text, Textarea } from "@/components/ui";

import { cartonCheckErrorMessage } from "../carton-check-errors";
import { completeInputSchema } from "../carton-check-input-schemas";
import { useCompleteCartonCheck } from "../carton-check-mutations";
import { completionRequestId } from "../carton-check-request-id";
import { completionReadiness } from "../carton-check-selectors";

import type { CartonCheckSession } from "../carton-check-types";
import type { FulfillmentTask } from "../types";

const C = UI_LABELS.cartonCheck.complete;
const N = UI_LABELS.cartonCheck.notice;
const K = CARTON_PAIR_LABELS.complete;
type Mode = "full" | "partial";

/** Complete the check (docs 08 §4.3; web `CompleteDialog`): full or partial; `requestId` per task + cartons. Backend phải re-check. */
export function CompleteCartonCheckSheet({
  session,
  onClose,
}: {
  session: CartonCheckSession;
  onClose: () => void;
}) {
  const ready = completionReadiness(session);
  const complete = useCompleteCartonCheck();
  const [mode, setMode] = useState<Mode>(ready.missing.length > 0 ? "partial" : "full");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FulfillmentTask | null>(null);
  const blocked = ready.pending.length > 0 || ready.toShip.length === 0;
  const modes = [
    {
      value: "full" as const,
      label: C.modeFull,
      description: ready.missing.length > 0 ? C.fullBlocked(ready.missing.length) : K.modeFullHint,
    },
    {
      value: "partial" as const,
      label: C.modePartial,
      description: ready.missing.length === 0 ? C.partialUnavailable : K.modePartialHint,
    },
  ].filter((option) =>
    option.value === "full" ? ready.missing.length === 0 : ready.missing.length > 0,
  );

  const submit = () => {
    if (complete.isPending) return;
    const parsed = completeInputSchema.safeParse({ mode, note });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? C.note);
    setError(null);
    complete.mutate(
      {
        taskId: session.taskId,
        requestId: completionRequestId(
          session.taskId,
          ready.toShip.map((carton) => carton.lpn),
        ),
        partial: mode === "partial",
        note: parsed.data.note || undefined,
      },
      {
        onSuccess: setResult,
        onError: (failure) =>
          setError(cartonCheckErrorMessage(failure, { starterName: session.startedByName })),
      },
    );
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={result ? C.resultTitle : C.title}
      scrollable
      dismissible={!complete.isPending}
    >
      <View className="gap-[12px]">
        {result ? (
          <>
            <Text tone="secondary">{mode === "partial" ? C.resultPartial : C.resultFull}</Text>
            {result.paymentDue && result.paymentDue.amountDueBeforeHandover > 0 ? (
              // BR-11: handover will be refused until the instalment due before delivery is collected
              <Text variant="meta" tone="warning">
                {`${N.paymentTitle}. ${N.paymentDescription(formatMoney(result.paymentDue.amountDueBeforeHandover, result.paymentDue.currency))}`}
              </Text>
            ) : null}
            <Button label={C.close} onPress={onClose} />
          </>
        ) : (
          <>
            <Text tone="secondary">{K.description}</Text>
            {ready.pending.length > 0 ? (
              <Text variant="meta" tone="danger">
                {`${CARTON_PAIR_LABELS.incomplete(ready.pending.length)} ${ready.pending.map((carton) => carton.lpn).join(", ")}`}
              </Text>
            ) : null}
            {ready.pending.length === 0 && ready.toShip.length === 0 ? (
              <Text variant="meta" tone="warning">
                {C.nothingDescription}
              </Text>
            ) : null}
            {ready.missing.map((line) => (
              <Text key={line.orderLineId} variant="meta" tone="secondary">
                {C.missingLine(line.sku, line.labeledUnits, line.wantedUnits)}
              </Text>
            ))}
            <RadioGroup
              options={modes}
              value={mode}
              onValueChange={setMode}
              accessibilityLabel={C.title}
            />
            {mode === "partial" ? (
              <Textarea
                label={C.note}
                value={note}
                onChangeText={setNote}
                placeholder={C.notePlaceholder}
                maxLength={CARTON_CHECK_LIMITS.noteMax}
              />
            ) : null}
            {error ? (
              <View accessible accessibilityRole="alert">
                <Text variant="meta" tone="danger">
                  {error}
                </Text>
              </View>
            ) : null}
            <Button
              label={mode === "partial" ? C.submitPartial : C.submitFull}
              disabled={blocked}
              loading={complete.isPending}
              onPress={submit}
            />
          </>
        )}
      </View>
    </Sheet>
  );
}
