import { View } from "react-native";

import { cartonCheckHoldReasonLabel } from "@/constants";
import { CARTON_PAIR_LABELS as P } from "@/constants/mobile";

import { Button, Text } from "@/components/ui";

import type { CartonCheckAccess } from "../carton-check-lifecycle";
import type { CartonCheckSession } from "../carton-check-types";
import type { useLabelPrint } from "./use-label-print";

/**
 * The labels line of the station (SPEC-0212 §1.1, §1.4): "In nhãn thùng mới (n)" while some carton has no label; a held
 * order says "Đơn đang tạm giữ (…). Chờ Sale gỡ rồi in nhãn" instead (the button comes back when Sale releases it);
 * "Thử in lại" after a PDF that did not open. Backend phải re-check (packing:UPDATE).
 */
export function LabelPrintBar(props: {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  print: ReturnType<typeof useLabelPrint>;
}) {
  const { session, access, print } = props;
  const toPrint = session.labelsToPrint;
  if (!access.canWork || (toPrint === 0 && !print.canRetry && !print.message)) return null;
  const held = session.holdReason ? P.held(cartonCheckHoldReasonLabel(session.holdReason)) : null;
  return (
    <View className="gap-[4px]">
      {toPrint > 0 && !held ? (
        <Button
          variant="secondary"
          label={P.print.newLabels(toPrint)}
          loading={print.busy}
          onPress={() => print.issueAndPrint(session)}
        />
      ) : null}
      {held && toPrint > 0 ? (
        <Text variant="meta" tone="warning">
          {held}
        </Text>
      ) : null}
      {print.canRetry ? (
        <Button
          variant="secondary"
          label={P.print.retry}
          loading={print.busy}
          onPress={() => print.retry(session.taskId)}
        />
      ) : null}
      {print.message ? (
        <View accessible accessibilityRole="alert">
          <Text variant="meta" tone="danger">
            {print.message}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
