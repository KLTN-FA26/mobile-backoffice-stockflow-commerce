import { useState } from "react";
import { View } from "react-native";

import { RECEIPT_MOBILE_LABELS as L } from "@/constants/mobile";

import { Button, Text } from "@/components/ui";

import type { ReceiptPackageDto } from "../types";

/** How many cartons show before "Xem thêm" (owner, 2026-11-30: a long LPN list was a long scroll). */
export const LPN_FOLD_AT = 6;
const MIN_PREFIX = 4;

/** The prefix every LPN shares, cut after its last "-" (e.g. "LPN-20261129-"); "" when none is worth it. */
export function sharedLpnPrefix(lpns: readonly string[]): string {
  if (lpns.length < 2) return "";
  let prefix = lpns[0] ?? "";
  for (const lpn of lpns) {
    while (!lpn.startsWith(prefix)) prefix = prefix.slice(0, -1);
  }
  const cut = prefix.lastIndexOf("-") + 1;
  return cut >= MIN_PREFIX ? prefix.slice(0, cut) : "";
}

/**
 * A line's cartons: the shared LPN prefix said once, each carton by the part that tells it apart
 * (read aloud in full), the first six with "Xem thêm" for the rest.
 */
export function LpnChips({ packages }: { packages: readonly ReceiptPackageDto[] }) {
  const [open, setOpen] = useState(false);
  const prefix = sharedLpnPrefix(packages.map((pkg) => pkg.lpn));
  const shown = open ? packages : packages.slice(0, LPN_FOLD_AT);
  const hidden = packages.length - LPN_FOLD_AT;

  return (
    <View className="gap-[8px]">
      {prefix ? (
        <Text variant="meta" tone="tertiary" mono>
          {L.lpnPrefix(prefix)}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-[6px]">
        {shown.map((pkg) => (
          <View
            key={pkg.id}
            accessible
            accessibilityLabel={pkg.lpn}
            className="self-start rounded-sm bg-bg-muted px-[10px] py-[6px]"
          >
            <Text variant="meta" mono weight="medium">
              {pkg.lpn.slice(prefix.length)}
            </Text>
          </View>
        ))}
      </View>
      {hidden > 0 ? (
        <View className="self-start">
          <Button
            variant="ghost"
            size="sm"
            label={open ? L.showFewerCartons : L.showMoreCartons(hidden)}
            onPress={() => setOpen((value) => !value)}
          />
        </View>
      ) : null}
    </View>
  );
}
