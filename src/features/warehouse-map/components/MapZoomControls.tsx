import { Maximize2, ZoomIn, ZoomOut } from "lucide-react-native";
import { View } from "react-native";

import { UI_LABELS } from "@/constants";

import { IconButton } from "@/components/ui";

import type { ReactNode } from "react";

const M = UI_LABELS.warehouseMap.map;
const ZOOM_STEP = 1.5;
export const ZOOM_MAX = 6;

/** A zoom kept between fit (1) and `ZOOM_MAX`. */
export const clampZoom = (zoom: number) => Math.min(ZOOM_MAX, Math.max(1, zoom));

/** "−" / fit / "+" under the plan (no pinch or Ctrl-wheel), with room for one more button on the left. */
export function MapZoomControls({
  zoom,
  onZoom,
  leading = null,
}: {
  zoom: number;
  onZoom: (zoom: number) => void;
  leading?: ReactNode;
}) {
  return (
    <View className="flex-row justify-end gap-[8px]" accessibilityLabel={M.zoomGroup}>
      {leading}
      <IconButton
        icon={ZoomOut}
        variant="outline"
        accessibilityLabel={M.zoomOut}
        disabled={zoom <= 1}
        onPress={() => onZoom(Math.max(1, zoom / ZOOM_STEP))}
      />
      <IconButton
        icon={Maximize2}
        variant="outline"
        accessibilityLabel={M.zoomReset}
        disabled={zoom === 1}
        onPress={() => onZoom(1)}
      />
      <IconButton
        icon={ZoomIn}
        variant="outline"
        accessibilityLabel={M.zoomIn}
        disabled={zoom >= ZOOM_MAX}
        onPress={() => onZoom(Math.min(ZOOM_MAX, zoom * ZOOM_STEP))}
      />
    </View>
  );
}
