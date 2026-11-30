import { useContext } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useAuthStore } from "@/lib/auth/auth-store";

import { Text } from "@/components/ui";

import { BrandMark } from "./BrandMark";
import { WarehouseSwitcher } from "./WarehouseSwitcher";

/**
 * A hub's header (owner, 2026-11-30, reference shot): the screen's one blue block (`ui-style.md`), in the
 * brighter `accent` blue (owner, 2026-11-30), flat — no gradient: the app's logo and name with the warehouse chip, a greeting with the worker's name and the warehouse chip, then the tab's name
 * large. The search box laid over its lower edge belongs to the hub.
 */
export function HubHero({ title }: { title: string }) {
  const insets = useContext(SafeAreaInsetsContext);
  const name = useAuthStore((state) => state.user?.fullName ?? state.user?.username ?? "");

  return (
    <View
      style={{ paddingTop: (insets?.top ?? 0) + 16 }}
      className="gap-[12px] rounded-b-xl bg-accent px-[16px] pb-[48px]"
    >
      <View className="flex-row items-center gap-[12px]">
        <BrandMark tone="inverse" />
        <WarehouseSwitcher />
      </View>
      <View>
        <Text variant="meta" tone="inverse" className="opacity-80">
          {MOBILE_LABELS.hub.greeting}
        </Text>
        <Text weight="semibold" tone="inverse" numberOfLines={1}>
          {name}
        </Text>
      </View>
      <Text
        variant="display"
        weight="bold"
        tone="inverse"
        accessibilityRole="header"
        className="text-[28px] leading-[34px]"
      >
        {title}
      </Text>
    </View>
  );
}
