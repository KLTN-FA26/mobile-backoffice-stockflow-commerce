import { Flashlight, FlashlightOff } from "lucide-react-native";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { MOBILE_LABELS } from "@/constants/mobile";

import { MOTION_MS } from "@/lib/tokens";

import { IconButton, Text } from "@/components/ui";

import { ScanLaser } from "./ScanLaser";
import { useWindowLayout } from "./use-window-layout";
import { VIEWFINDER } from "./viewfinder-geometry";

import type { Rect } from "./viewfinder-geometry";

export const VIEWFINDER_ROW_TEST_ID = "scan-viewfinder-row";
export const VIEWFINDER_WINDOW_TEST_ID = "scan-viewfinder-window";
const CORNER = 28;
const CORNER_WIDTH = 4;
const { scan } = MOBILE_LABELS;

export type ScanViewfinderProps = {
  /** Goes up by one for every code taken: the window flashes green, like a handheld scanner's "beep". */
  hits: number;
  torch: boolean;
  onToggleTorch: () => void;
  continuous: boolean;
  /** The window as drawn, in this overlay's coordinates (same origin as the camera picture): what the scan filter aims at. */
  onWindowLayout?: (rect: Rect) => void;
};

const CORNERS = [
  { key: "tl", className: "left-0 top-0 rounded-tl-[12px]" },
  { key: "tr", className: "right-0 top-0 rounded-tr-[12px]" },
  { key: "bl", className: "bottom-0 left-0 rounded-bl-[12px]" },
  { key: "br", className: "bottom-0 right-0 rounded-br-[12px]" },
] as const;

/** The dimmed frame around the window: the picture stays bright only where the code should be. */
const Scrim = ({ className }: { className: string }) => (
  <View pointerEvents="none" className={`bg-header-bg/60 ${className}`} />
);

/**
 * The handheld-scanner look over the camera picture (owner's request, 2026-11-30): a dimmed frame, a bright window with
 * corner marks, a laser line sweeping it, a green flash on each code taken, a hint, and the torch for dark aisles.
 * It reports where the window is drawn (`onWindowLayout`); `LiveCamera` accepts only codes centred inside it.
 */
export function ScanViewfinder({
  hits,
  torch,
  onToggleTorch,
  continuous,
  onWindowLayout,
}: ScanViewfinderProps) {
  const flash = useSharedValue(0);
  const { onRowLayout, onBoxLayout } = useWindowLayout(onWindowLayout);

  useEffect(() => {
    if (hits === 0) return;
    flash.value = 1;
    flash.value = withTiming(0, { duration: MOTION_MS.standard * 2 });
  }, [hits, flash]);

  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  return (
    <View pointerEvents="box-none" className="absolute inset-0">
      <Scrim className="flex-1" />
      <View
        pointerEvents="none"
        className="flex-row"
        style={{ height: VIEWFINDER.height }}
        onLayout={onRowLayout}
        testID={VIEWFINDER_ROW_TEST_ID}
      >
        <Scrim className="flex-1" />
        <View
          style={{ width: VIEWFINDER.width, height: VIEWFINDER.height }}
          onLayout={onBoxLayout}
          testID={VIEWFINDER_WINDOW_TEST_ID}
        >
          {CORNERS.map((corner) => (
            <View
              key={corner.key}
              className={`absolute border-header-ink ${corner.className}`}
              style={{
                width: CORNER,
                height: CORNER,
                borderWidth: 0,
                ...cornerBorders(corner.key),
              }}
            />
          ))}
          <ScanLaser height={VIEWFINDER.height} />
          <Animated.View
            className="absolute inset-0 rounded-[12px] border-positive bg-positive/20"
            style={[{ borderWidth: CORNER_WIDTH }, flashStyle]}
          />
        </View>
        <Scrim className="flex-1" />
      </View>
      <View
        pointerEvents="box-none"
        className="flex-1 items-center gap-[16px] bg-header-bg/60 pt-[20px]"
      >
        <Text className="px-[24px] text-center text-header-ink">
          {continuous ? scan.aimContinuous : scan.aim}
        </Text>
        <View className="rounded-full bg-header-bg">
          <IconButton
            icon={torch ? FlashlightOff : Flashlight}
            iconColor="header-ink"
            accessibilityLabel={torch ? scan.torchOff : scan.torchOn}
            checked={torch}
            onPress={onToggleTorch}
            size={52}
            className="rounded-full"
          />
        </View>
      </View>
    </View>
  );
}

/** Each corner mark is two sides of a rounded square. */
function cornerBorders(key: (typeof CORNERS)[number]["key"]) {
  const width = CORNER_WIDTH;
  switch (key) {
    case "tl":
      return { borderLeftWidth: width, borderTopWidth: width };
    case "tr":
      return { borderRightWidth: width, borderTopWidth: width };
    case "bl":
      return { borderBottomWidth: width, borderLeftWidth: width };
    case "br":
      return { borderBottomWidth: width, borderRightWidth: width };
  }
}
