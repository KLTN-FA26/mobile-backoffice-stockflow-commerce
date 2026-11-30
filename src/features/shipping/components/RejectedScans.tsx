import { View } from "react-native";

import { UI_LABELS } from "@/constants";

import { Button, Text } from "@/components/ui";

import { useRejectedScansStore } from "../rejected-scans-store";

import type { RejectedScan } from "../rejected-scans-store";

const S = UI_LABELS.shipping.scan;
const EMPTY: RejectedScan[] = [];

/** Drops codes now on the truck (rescanned, or the BE took it though the reply was lost): the list says what to take off. */
export function withoutLoaded(
  items: readonly RejectedScan[],
  loadedCodes: readonly string[],
): RejectedScan[] {
  const loaded = new Set(loadedCodes.map((code) => code.toUpperCase()));
  return items.filter((item) => !loaded.has(item.packageCode.toUpperCase()));
}

/** A load's failed scans, kept across screens and restarts for the session (rejected-scans-store). */
export function useRejectedScans(loadId: string) {
  const items = useRejectedScansStore((state) => state.byLoad[loadId] ?? EMPTY);
  const add = useRejectedScansStore((state) => state.add);
  const clear = useRejectedScansStore((state) => state.clear);
  return {
    items,
    add: (codes: readonly string[], message: string) => add(loadId, codes, message),
    clear: () => clear(loadId),
  };
}

/**
 * The codes just refused, until cleared (web `RejectedScans`): a scanner sends codes back to back, so one red message
 * is soon replaced; this list says which parcels must come off the truck (docs 09 §4 step 4).
 */
export function RejectedScans({ items, onClear }: { items: RejectedScan[]; onClear: () => void }) {
  if (items.length === 0) return null;
  return (
    <View className="bg-danger-subtle gap-[8px] rounded-md p-[12px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text variant="meta" weight="semibold" tone="danger" className="flex-1">
          {`${S.rejectedTitle} (${items.length})`}
        </Text>
        <Button label={S.clearRejected} variant="ghost" size="sm" onPress={onClear} />
      </View>
      {items.map((item) => (
        <Text key={item.key} variant="meta" tone="secondary">
          <Text variant="meta" weight="semibold" mono>
            {item.packageCode}
          </Text>
          {` — ${item.message}`}
        </Text>
      ))}
    </View>
  );
}
