import { ArrowRight, MapPin, Target } from "lucide-react-native";
import { View } from "react-native";

import { PUTAWAY_DETAIL_LABELS as D, PUTAWAY_LABELS as L } from "@/constants";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { SHADOW_SM } from "@/lib/tokens";

import { StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import type { PutawayTask } from "../types";

export const PUTAWAY_CARTON_HERO_TEST_ID = "putaway-carton-hero";

/**
 * The carton to check before scanning (owner, 2026-11-30: it sat under the fold): its LPN large, the
 * item, lot and quantity, then where it stands and the best bin — the route the worker walks.
 */
export function PutawayCartonHero({ task }: { task: PutawayTask }) {
  const colors = useThemeColors();
  const best = task.suggestions[0]?.locationCode;

  return (
    <View
      testID={PUTAWAY_CARTON_HERO_TEST_ID}
      style={SHADOW_SM}
      className="gap-[14px] rounded-lg bg-bg-surface p-[16px]"
    >
      <View className="flex-row items-start justify-between gap-[12px]">
        <View className="min-w-0 flex-1 gap-[4px]">
          <Text mono weight="semibold" numberOfLines={1} className="text-[20px] leading-[26px]">
            {task.lpn ?? task.sku}
          </Text>
          <Text variant="meta" tone="secondary" numberOfLines={1}>
            {task.sku}
          </Text>
          {task.lotNumber ? (
            <Text variant="meta" tone="tertiary" mono numberOfLines={1}>
              {`${D.lot} ${task.lotNumber}`}
            </Text>
          ) : null}
        </View>
        <View className="items-end gap-[6px]">
          <StatusDot domain="putaway" status={task.status} />
          <Text weight="bold" numeric className="text-[18px] leading-[24px]">
            {D.units(String(task.quantity))}
          </Text>
        </View>
      </View>
      <View className="flex-row items-center gap-[8px] rounded-md bg-bg-subtle px-[12px] py-[10px]">
        <MapPin size={16} color={colors["ink-tertiary"]} />
        <View className="min-w-0 flex-1">
          <Text variant="small" tone="tertiary">
            {`${D.sourceLocation} · ${L.source[task.source]}`}
          </Text>
          <Text mono weight="semibold" numberOfLines={1}>
            {task.sourceLocationCode}
          </Text>
        </View>
        {best ? (
          <>
            <ArrowRight size={16} color={colors["ink-tertiary"]} />
            <View className="min-w-0 flex-1 items-end">
              <View className="flex-row items-center gap-[4px]">
                <Target size={12} color={colors.brand} />
                <Text variant="small" className="text-brand">
                  {D.best}
                </Text>
              </View>
              <Text mono weight="semibold" numberOfLines={1} className="text-brand">
                {best}
              </Text>
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}
