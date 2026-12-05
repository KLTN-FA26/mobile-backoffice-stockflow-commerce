import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { GestureDetector, usePinchGesture } from "react-native-gesture-handler";
import Svg from "react-native-svg";

import { UI_LABELS } from "@/constants";

import { zoneColors } from "../selectors";

import { clampZoom } from "./MapZoomControls";
import { PlanFloor } from "./PlanFloor";
import { PlanArea, PlanBoundary } from "./PlanShapes";
import { PlanShelf } from "./PlanShelf";
import { PAD } from "./plan-geometry";

import type { WarehouseLayout } from "../types";
import type { ReactNode } from "react";
import type { LayoutChangeEvent, StyleProp, ViewStyle } from "react-native";

const M = UI_LABELS.warehouseMap.map;

/** The plan's pinch gesture, for tests (`getByGestureTestId`); the full-screen plan adds `-full`. */
export const PLAN_PINCH_TEST_ID = "plan-pinch";

/**
 * The plan's SVG in its box: zoom 1 fits the whole floor in the box it measures (a fixed-height card or the whole
 * screen), larger zooms scroll both ways. Two fingers pinch to zoom (owner, 2026-12-06), between fit and the buttons' max.
 */
export function PlanCanvas({
  layout,
  lit,
  zoom,
  onZoom,
  overlay,
  onSelect,
  style,
  pinchTestId = PLAN_PINCH_TEST_ID,
}: {
  layout: WarehouseLayout;
  lit: string | null;
  zoom: number;
  onZoom: (zoom: number) => void;
  overlay: ReactNode;
  onSelect: (id: string) => void;
  style: StyleProp<ViewStyle>;
  pinchTestId?: string;
}) {
  const { mapWidth: width, mapHeight: height, name } = layout.warehouse;
  const colors = zoneColors(layout);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const fullW = width + 2 * PAD;
  const fullH = height + 2 * PAD;
  const fit = box.width > 0 && box.height > 0 ? Math.min(box.width / fullW, box.height / fullH) : 0;
  const scale = fit * zoom;
  // The zoom when the fingers came down: the pinch's scale is relative to it
  const pinchStart = useRef(zoom);
  const pinch = usePinchGesture({
    testID: pinchTestId,
    runOnJS: true,
    onBegin: () => {
      pinchStart.current = zoom;
    },
    onUpdate: (event) => onZoom(clampZoom(pinchStart.current * event.scale)),
  });
  const onLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setBox({ width: w, height: h });
  };

  return (
    <GestureDetector gesture={pinch}>
      <View
        onLayout={onLayout}
        style={style}
        accessible
        accessibilityLabel={M.canvasLabel(name)}
        accessibilityHint={M.disclaimer}
      >
        {scale > 0 ? (
          <ScrollView nestedScrollEnabled contentContainerStyle={{ flexGrow: 1 }}>
            <ScrollView
              horizontal
              nestedScrollEnabled
              style={{ minHeight: box.height }}
              contentContainerStyle={{
                flexGrow: 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Svg
                viewBox={`${-PAD} ${-PAD} ${fullW} ${fullH}`}
                width={fullW * scale}
                height={fullH * scale}
              >
                <PlanFloor width={width} height={height} />
                {layout.areas.map((area) => (
                  <PlanArea
                    key={area.id}
                    area={area}
                    selected={area.id === lit}
                    onSelect={() => onSelect(area.id)}
                  />
                ))}
                {layout.shelves.map((shelf) => (
                  <PlanShelf
                    key={shelf.id}
                    shelf={shelf}
                    zoneColor={shelf.zoneId ? colors.get(shelf.zoneId) : undefined}
                    selected={shelf.id === lit}
                    onSelect={() => onSelect(shelf.id)}
                  />
                ))}
                {layout.boundaries.map((boundary) => (
                  <PlanBoundary key={boundary.id} boundary={boundary} />
                ))}
                {overlay}
              </Svg>
            </ScrollView>
          </ScrollView>
        ) : null}
      </View>
    </GestureDetector>
  );
}
