import { View } from "react-native";

import { PUTAWAY_DETAIL_LABELS as D, PUTAWAY_LIMITS } from "@/constants";
import { PUTAWAY_SCAN_LABELS as S } from "@/constants/mobile";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { PutawayHeldCodes } from "./PutawayHeldCodes";

import type { PutawayTask } from "../types";
import type { PutawayConfirmState } from "./use-putaway-confirm";

export type PutawayConfirmCardProps = {
  task: PutawayTask;
  confirm: PutawayConfirmState;
  /** The bin used for the previous carton ("Cất thùng tiếp theo"): offered again in one tap. */
  lastBin: string | null;
};

/**
 * The card being worked on (docs 05 §4.4 steps 7–8, web `PutawayConfirmCard`), with the picking station's smart scan
 * (owner, 2026-12-04): one input and the camera that stays open — scan the carton's LPN and the bin, either first; each
 * code is told apart on its own, ticked below the input, and the second one sends. The hint says which code is next.
 * One-tap bins (the BE's alternative after a refusal, the best suggestion, the bin just used) only fill the bin: the bin
 * put away is the one scanned or chosen. BR-07: another bin is fine, no reason asked. Backend phải re-check.
 */
export function PutawayConfirmCard({ task, confirm, lastBin }: PutawayConfirmCardProps) {
  const best = task.suggestions[0]?.locationCode;
  const oneTap = [confirm.alternative, best, lastBin].filter(
    (code, index, all): code is string => !!code && all.indexOf(code) === index,
  );

  return (
    <Card className="gap-[14px] border-2 border-brand p-[16px]">
      <Text weight="semibold">{D.confirmTitle}</Text>
      <ScanField
        label={S.field.label}
        placeholder={S.field.placeholder}
        hint={S.next[confirm.next]}
        maxLength={PUTAWAY_LIMITS.codeMax}
        cameraMode="continuous"
        pending={confirm.pending}
        onSubmit={confirm.scan}
        feedback={confirm.feedback}
      />
      <PutawayHeldCodes held={confirm.held} />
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
