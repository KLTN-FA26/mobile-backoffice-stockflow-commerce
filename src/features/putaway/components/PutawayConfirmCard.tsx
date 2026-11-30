import { useRef } from "react";
import { View } from "react-native";

import { PUTAWAY_DETAIL_LABELS as D, PUTAWAY_LIMITS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { ScanStep } from "./ScanStep";

import type { PutawayTask } from "../types";
import type { PutawayConfirmState } from "./use-putaway-confirm";
import type { ScanFieldHandle } from "@/components/mobile/scan/ScanField";

const danger = (message: string | undefined) =>
  message ? { tone: "danger" as const, message } : null;

export type PutawayConfirmCardProps = {
  task: PutawayTask;
  confirm: PutawayConfirmState;
  /** The bin used for the previous carton ("Cất thùng tiếp theo"): offered again in one tap. */
  lastBin: string | null;
};

/**
 * The card being worked on (docs 05 §4.4 steps 7–8, web `PutawayConfirmCard`): scan the LPN, then the bin — the bin
 * scan sends. One-tap bins (the BE's alternative after a refusal, the best suggestion, the bin just used) only fill
 * the field: the bin put away is the one scanned or chosen. BR-07: another bin is fine, no reason asked.
 */
export function PutawayConfirmCard({ task, confirm, lastBin }: PutawayConfirmCardProps) {
  const best = task.suggestions[0]?.locationCode;
  // The LPN scan is taken (tone, haptic, green) and hands the keyboard to the bin field, as the web: a wedge scanner's
  // bin code would otherwise land in the LPN field and overwrite the carton, with nothing sent
  const binField = useRef<ScanFieldHandle>(null);
  const scanned = useScanFeedback();
  const takeLpn = (code: string) => {
    confirm.setLpn(code);
    scanned.show({ tone: "positive", message: MOBILE_LABELS.scan.accepted(code) });
    binField.current?.focus();
  };
  const oneTap = [confirm.alternative, best, lastBin].filter(
    (code, index, all): code is string => !!code && all.indexOf(code) === index,
  );

  return (
    <Card className="gap-[18px] p-[16px]">
      <Text weight="semibold">{D.confirmTitle}</Text>
      {confirm.banner ? (
        <View accessible accessibilityRole="alert" className="rounded-md bg-danger/10 p-[12px]">
          <Text variant="meta" tone="danger">
            {confirm.banner}
          </Text>
        </View>
      ) : null}
      <ScanStep step={1} title={D.lpnField} done={confirm.values.lpn || undefined}>
        <ScanField
          label={D.lpnField}
          labelHidden
          placeholder={D.lpnPlaceholder}
          hint={D.lpnHint}
          maxLength={PUTAWAY_LIMITS.lpnMax}
          onSubmit={takeLpn}
          feedback={danger(confirm.errors.lpn) ?? scanned.feedback}
          autoFocus
        />
      </ScanStep>
      <ScanStep step={2} title={D.locationField} done={confirm.values.locationCode || undefined}>
        <ScanField
          ref={binField}
          label={D.locationField}
          labelHidden
          placeholder={D.locationPlaceholder}
          hint={D.locationHint}
          maxLength={PUTAWAY_LIMITS.codeMax}
          onSubmit={confirm.scanBin}
          pending={confirm.pending}
          feedback={danger(confirm.errors.locationCode)}
        />
      </ScanStep>
      {oneTap.length > 0 ? (
        <View className="flex-row flex-wrap gap-[8px]">
          {oneTap.map((code) => (
            <Button
              key={code}
              size="sm"
              variant="secondary"
              label={code === lastBin && code !== best ? D.takeLast(code) : D.takeAlternative(code)}
              onPress={() => confirm.chooseBin(code)}
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}
