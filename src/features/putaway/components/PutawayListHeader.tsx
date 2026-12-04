import { router } from "expo-router";
import { View } from "react-native";

import { PUTAWAY_LABELS as L, PUTAWAY_LIMITS } from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";
import { PUTAWAY_MOBILE_LABELS as PM } from "@/constants/mobile/putaway";

import { useScanFeedback } from "@/hooks/use-scan-feedback";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { SearchField } from "@/components/shared";

import { isPutawayTaskClosed } from "../lifecycle";

import type { PutawayTask } from "../types";

export type PutawayListHeaderProps = {
  warehouseId: string;
  q: string;
  onQChange: (q: string) => void;
  /** The loaded cartons, for the scan bar; none yet = no scan bar (web `PutawayScanBar`). */
  tasks: readonly PutawayTask[];
};

/**
 * One carton at a time in the working warehouse (N9; the web takes it from the warehouse-map tab): the scan bar that
 * opens a loaded carton by its LPN and the text filter on loaded rows. Trips have their own hub item (owner, 2026-11-30).
 */
export function PutawayListHeader(props: PutawayListHeaderProps) {
  const { feedback, show } = useScanFeedback();

  const onScan = (code: string) => {
    const hit = props.tasks.find(
      (task) => task.lpn?.toUpperCase() === code.toUpperCase() && !isPutawayTaskClosed(task.status),
    );
    if (!hit) return show({ tone: "danger", message: PM.scanNotFound(code) });
    show({ tone: "positive", message: PM.scanOpened(code) });
    router.navigate(MOBILE_ROUTES.putaway.task(hit.id));
  };

  return (
    <View className="gap-[12px] px-[16px] pb-[8px] pt-[12px]">
      {props.tasks.length > 0 ? (
        <ScanField
          label={PM.scanLabel}
          placeholder={PM.scanPlaceholder}
          hint={PM.scanHint}
          maxLength={PUTAWAY_LIMITS.lpnMax}
          onSubmit={onScan}
          feedback={feedback}
        />
      ) : null}
      {props.warehouseId ? (
        <SearchField
          value={props.q}
          onChangeText={props.onQChange}
          placeholder={L.searchPlaceholder}
        />
      ) : null}
    </View>
  );
}
