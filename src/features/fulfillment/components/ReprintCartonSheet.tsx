import { useState } from "react";
import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { CARTON_PAIR_LABELS as P } from "@/constants/mobile";

import { Button, Sheet, Text } from "@/components/ui";

import { cartonCheckErrorMessage } from "../carton-check-errors";
import { useReprintCartonLabel } from "../carton-check-mutations";

import { useOpenLabelsPdf } from "./use-label-print";

import type { Carton, CartonCheckSession } from "../carton-check-types";

const R = UI_LABELS.cartonCheck.reprint;

/**
 * Reprint one carton's label (docs 08 BR-08, SPEC-0212 §1.3): the old label stops working, version +1, and the carton is
 * checked again (LPN + new label). The new sheet opens in the print box. No reason is asked (the BE's `reason` is
 * optional). Backend phải re-check (packing:UPDATE, starter or manager).
 */
export function ReprintCartonSheet(props: {
  session: CartonCheckSession;
  carton: Carton;
  onClose: () => void;
}) {
  const { session, carton, onClose } = props;
  const reprint = useReprintCartonLabel();
  const openPdf = useOpenLabelsPdf();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The label is already new: a retry only opens the PDF again (a second reprint would void it too)
  const [reprinted, setReprinted] = useState(false);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    if (!reprinted) {
      try {
        await reprint.mutateAsync({
          taskId: session.taskId,
          lpn: carton.lpn,
          fromVersion: carton.labelVersion,
        });
        setReprinted(true);
      } catch (failure: unknown) {
        setBusy(false);
        return setError(cartonCheckErrorMessage(failure, { starterName: session.startedByName }));
      }
    }
    try {
      await openPdf(session.taskId, [carton.lpn]);
      onClose();
    } catch {
      // The PDF did not open: say it here, the next tap opens it again
      setBusy(false);
      setError(P.print.notReady);
    }
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={R.title(carton.lpn)}
      dismissible={!busy}
    >
      <View className="gap-[12px]">
        <Text tone="secondary">{R.description(carton.labelVersion)}</Text>
        {error ? (
          <View accessible accessibilityRole="alert">
            <Text variant="meta" tone="danger">
              {error}
            </Text>
          </View>
        ) : null}
        <Button label={R.submit} loading={busy} onPress={() => void submit()} />
      </View>
    </Sheet>
  );
}
