import { FlashList } from "@shopify/flash-list";
import { useRef, useState } from "react";
import { View } from "react-native";

import {
  CYCLE_COUNT_ACTION,
  CYCLE_COUNT_LABELS as L,
  CYCLE_COUNT_STATUS,
} from "@/constants/cycle-count";
import { MOBILE_LABELS } from "@/constants/mobile";
import { CYCLE_COUNT_MOBILE_LABELS as CM } from "@/constants/mobile/inventory";
import { CYCLE_COUNT_PERMISSIONS } from "@/constants/permissions";

import { usePermissionChecker } from "@/lib/auth";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { STATION_SCROLL_BOTTOM_PADDING } from "@/components/mobile/StationScroll";
import { useBottomClearance } from "@/components/mobile/use-bottom-clearance";
import { ConfirmSheet } from "@/components/shared";
import { toast } from "@/components/shared/Toast";
import { Text } from "@/components/ui";

import { cycleCountActionError } from "../cycle-count-errors";
import {
  allowedCycleCountActions,
  canCountCycleCount,
  isCycleCountOpen,
} from "../cycle-count-lifecycle";
import { useCountCycleCountLine, useSubmitCycleCount } from "../cycle-count-mutations";
import { isFullyCounted } from "../cycle-count-selectors";

import { CycleCountLineCard } from "./CycleCountLineCard";
import { CycleCountScanCard } from "./CycleCountScanCard";
import { CycleCountSummary } from "./CycleCountSummary";

import type { CycleCount, CycleCountLine } from "../cycle-count-types";

/**
 * The counting station (web `CycleCountSheet` + `CycleCountLines` + `CycleCountActions`): the sheet, the scan card while
 * the user may count, every carton line with "Không thấy", and "Nộp phiếu" at the bottom — pressable once every line is
 * counted (docs 20 §4.2 c7). Cancel and recount are the manager's (APPROVE), on the web. UI-only — the BE checks the
 * permission, the assignee and the status.
 */
export function CycleCountStation({ count }: { count: CycleCount }) {
  const can = usePermissionChecker();
  // Backend phải re-check (docs 20 §4.2 b: inventory-cycle-counts:UPDATE, assignee, sheet open)
  const canCount = canCountCycleCount(count.status, can);
  const canSubmit = allowedCycleCountActions(count.status, can).includes(CYCLE_COUNT_ACTION.SUBMIT);
  const clearance = useBottomClearance();
  const countLine = useCountCycleCountLine(count.id);
  const submit = useSubmitCycleCount(count.id);
  const [busyLineId, setBusyLineId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fullyCounted = isFullyCounted(count.lines);

  // A ref, not the rendered state: two taps in one frame must not send two reports
  const marking = useRef(false);
  const markMissing = (line: CycleCountLine) => {
    if (marking.current) return;
    marking.current = true;
    setBusyLineId(line.id);
    countLine.mutate(
      { lineId: line.id, input: { found: false } },
      {
        onError: (failure) => toast.error(cycleCountActionError(failure).detail),
        onSettled: () => {
          marking.current = false;
          setBusyLineId(null);
        },
      },
    );
  };

  const onSubmit = () => {
    setSubmitError(null);
    submit.mutate(undefined, {
      onSuccess: () => setConfirming(false),
      onError: (failure) => setSubmitError(cycleCountActionError(failure).detail),
    });
  };

  const header = (
    <View className="gap-[12px] pb-[12px]">
      <CycleCountSummary count={count} />
      {canCount ? <CycleCountScanCard count={count} /> : null}
      <Text weight="semibold" className="pt-[12px]">
        {L.lines}
      </Text>
    </View>
  );

  return (
    <>
      <FlashList
        data={count.lines}
        keyExtractor={(line) => line.id}
        renderItem={({ item }) => (
          <View className="pb-[12px]">
            <CycleCountLineCard
              line={item}
              canCount={canCount}
              busy={busyLineId !== null}
              onMissing={markMissing}
            />
          </View>
        )}
        ListHeaderComponent={header}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: STATION_SCROLL_BOTTOM_PADDING + clearance,
        }}
        keyboardShouldPersistTaps="handled"
      />
      {canSubmit ? (
        <BottomActionBar
          primary={{
            label: L.submit,
            disabled: !fullyCounted || submit.isPending,
            onPress: () => setConfirming(true),
          }}
          disabledReason={fullyCounted ? undefined : CM.submitBlocked}
        />
      ) : count.status === CYCLE_COUNT_STATUS.COMPLETED ||
        (isCycleCountOpen(count.status) && can(CYCLE_COUNT_PERMISSIONS.approve)) ? (
        // What is left (cancel, recount) is the manager's, on the web
        <BottomActionBar disabledReason={MOBILE_LABELS.cycleCount.managerOnWeb} />
      ) : null}
      <ConfirmSheet
        open={confirming}
        onOpenChange={(open) => {
          setConfirming(open);
          // Like the web's close(): a refusal belongs to the attempt it answered
          if (!open) setSubmitError(null);
        }}
        title={L.submit}
        description={L.submitDescription}
        confirmLabel={L.submit}
        variant="default"
        loading={submit.isPending}
        closeOnConfirm={false}
        error={submitError}
        onConfirm={onSubmit}
      />
    </>
  );
}
