import { useState } from "react";
import { View } from "react-native";

import { CARTON_CHECK_LIMITS, UI_LABELS } from "@/constants";

import { Sheet, Button, Text, Textarea } from "@/components/ui";

import { cartonCheckErrorMessage } from "../carton-check-errors";
import { removalInputSchema } from "../carton-check-input-schemas";
import { useRemoveCarton } from "../carton-check-mutations";

import type { Carton, CartonCheckSession } from "../carton-check-types";

const R = UI_LABELS.cartonCheck.remove;

/**
 * Remove a damaged carton (docs 08 §4.2 step 4; web `RemoveCartonDialog`): it goes to the put-back queue, then whole
 * into QUARANTINE; the shortfall is handled as a short pick. The note is optional. Backend phải re-check.
 */
export function RemoveCartonSheet(props: {
  session: CartonCheckSession;
  carton: Carton;
  onClose: () => void;
}) {
  const { session, carton, onClose } = props;
  const remove = useRemoveCarton();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    if (remove.isPending) return;
    const parsed = removalInputSchema.safeParse({ note });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? R.note);
    setError(null);
    remove.mutate(
      { taskId: session.taskId, lpn: carton.lpn, note: parsed.data.note || undefined },
      {
        onSuccess: onClose,
        onError: (failure) =>
          setError(cartonCheckErrorMessage(failure, { starterName: session.startedByName })),
      },
    );
  };
  return (
    <Sheet
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={R.title(carton.lpn)}
      scrollable
      dismissible={!remove.isPending}
    >
      <View className="gap-[12px]">
        <Text tone="secondary">{R.description}</Text>
        <Textarea
          label={R.note}
          value={note}
          onChangeText={(value) => {
            setNote(value);
            setError(null);
          }}
          placeholder={R.notePlaceholder}
          maxLength={CARTON_CHECK_LIMITS.noteMax}
          error={error ?? undefined}
        />
        <Text variant="meta" tone="tertiary">
          {R.noteHint}
        </Text>
        <Button variant="danger" label={R.submit} loading={remove.isPending} onPress={submit} />
      </View>
    </Sheet>
  );
}
