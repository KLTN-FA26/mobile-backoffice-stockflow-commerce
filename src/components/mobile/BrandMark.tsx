import { Image, View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { cn } from "@/lib/utils";

import { Text } from "@/components/ui";

import logo from "../../../assets/brand/logo.png";

export type BrandMarkProps = {
  /** Logo side, in px. */
  size?: number;
  /** `inverse`: white name, on a blue block. */
  tone?: "primary" | "inverse";
};

/**
 * The app's logo (the web's `public/logo.png`) and its name, StockFlowCommerce (owner, 2026-11-30):
 * on the hub headers and the sign-in / warehouse picker panels.
 */
export function BrandMark({ size = 32, tone = "primary" }: BrandMarkProps) {
  return (
    <View className="min-w-0 flex-1 flex-row items-center gap-[10px]">
      <View
        style={{ width: size, height: size }}
        className={cn(
          "items-center justify-center",
          tone === "inverse" && "rounded-md bg-bg-surface",
        )}
      >
        <Image
          source={logo}
          accessible
          accessibilityRole="image"
          accessibilityLabel={MOBILE_LABELS.appName}
          style={{
            width: size - (tone === "inverse" ? 6 : 0),
            height: size - (tone === "inverse" ? 6 : 0),
          }}
          resizeMode="contain"
        />
      </View>
      <Text weight="semibold" tone={tone} numberOfLines={1} className="shrink">
        {MOBILE_LABELS.appName}
      </Text>
    </View>
  );
}
