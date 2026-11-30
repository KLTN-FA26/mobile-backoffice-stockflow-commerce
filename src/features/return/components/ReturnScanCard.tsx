import { useState } from "react";
import { View } from "react-native";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { MOBILE_LABELS } from "@/constants/mobile";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card, Segmented } from "@/components/shared";
import { Button, Checkbox, Input, Text } from "@/components/ui";

import { useReturnScan } from "./use-return-scan";

import type { ReturnReceipt } from "../types";

const D = RETURN_RECEIPT_LABELS.detail;
const [NORMAL = "", ...CONDITIONS] = D.conditionQuick;

/**
 * The card being worked on (station, mobile-backoffice.md): scan or type an LPN, with the carton's state
 * (quick condition; opened + real count, WF-05 TH-4). Feedback and the resend / skip of a failed send
 * sit under the field. Backend phải re-check (BR-14 docs 03 §6).
 */
export function ReturnScanCard({ receipt }: { receipt: ReturnReceipt }) {
  const [condition, setCondition] = useState("");
  const [opened, setOpened] = useState(false);
  const [counted, setCounted] = useState("");
  // Web ReturnCartonScan `blank(...)`: the next carton starts from a clean state.
  const scan = useReturnScan(receipt, { condition, opened, counted }, () => {
    setCondition("");
    setOpened(false);
    setCounted("");
  });

  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <ScanField
        label={D.scan}
        placeholder={D.scanPlaceholder}
        onSubmit={scan.submit}
        pending={scan.sending}
        feedback={scan.feedback}
        autoFocus
      />
      {scan.pending === null ? null : (
        <View
          accessible
          accessibilityRole="alert"
          className="gap-[8px] rounded-md bg-warning/10 p-[12px]"
        >
          <Text variant="meta">{MOBILE_LABELS.scan.pendingCode(scan.pending)}</Text>
          <View className="flex-row gap-[8px]">
            <Button
              size="sm"
              label={MOBILE_LABELS.scan.resend}
              onPress={scan.resend}
              className="flex-1"
            />
            <Button
              size="sm"
              variant="secondary"
              label={MOBILE_LABELS.scan.skip}
              onPress={scan.skip}
            />
          </View>
        </View>
      )}
      <Text variant="meta" tone="tertiary">
        {D.conditionQuickLabel}
      </Text>
      <Segmented
        options={[{ value: "", label: NORMAL }, ...CONDITIONS.map((c) => ({ value: c, label: c }))]}
        value={condition}
        onValueChange={setCondition}
      />
      <Checkbox label={D.opened} checked={opened} onCheckedChange={setOpened} />
      {opened ? (
        <Input
          label={D.counted}
          value={counted}
          onChangeText={setCounted}
          keyboardType="number-pad"
        />
      ) : null}
    </Card>
  );
}
