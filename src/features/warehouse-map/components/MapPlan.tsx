import { Maximize2, ZoomIn, ZoomOut } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import Svg from "react-native-svg";

import { UI_LABELS } from "@/constants";

import { Card } from "@/components/shared";
import { IconButton } from "@/components/ui";

import { zoneColors } from "../selectors";

import { PlanFloor } from "./PlanFloor";
import { PlanArea, PlanBoundary } from "./PlanShapes";
import { PlanShelf } from "./PlanShelf";
import { PAD } from "./plan-geometry";

import type { WarehouseLayout } from "../types";
import type { ReactNode } from "react";
import type { LayoutChangeEvent } from "react-native";

const M = UI_LABELS.warehouseMap.map;
const ZOOM_STEP = 1.5;
const ZOOM_MAX = 6;
/** The plan box height on the phone (pt); the width is the card's. */
const PLAN_HEIGHT = 320;

/**
 * The 2D plan (web `MapCanvas2D`): SVG `viewBox` in metres, origin top-left like BE `Footprint`. Zoom 1 fits the whole
 * floor in the box; "+" / "−" zoom by steps and the box scrolls both ways (no hover / Ctrl-wheel on a phone). Tapping a
 * shelf or area selects it; the list under the map is the accessible way to pick (SVG shapes are not reachable by
 * VoiceOver / TalkBack, and a 1 m shelf is a few points wide at fit zoom).
 */
export function MapPlan({
  layout,
  selectedId,
  focusId = null,
  overlay = null,
  onSelect,
}: {
  layout: WarehouseLayout;
  selectedId: string | null;
  /** The place a putaway stop / pick line asked for: lit up like a selection while nothing else is selected. */
  focusId?: string | null;
  /** Drawn over the plan, in its metres (the putaway trip's route). */
  overlay?: ReactNode;
  onSelect: (id: string) => void;
}) {
  const lit = selectedId ?? focusId;
  const { mapWidth: width, mapHeight: height, name } = layout.warehouse;
  const colors = zoneColors(layout);
  const [zoom, setZoom] = useState(1);
  const [boxWidth, setBoxWidth] = useState(0);
  const fullW = width + 2 * PAD;
  const fullH = height + 2 * PAD;
  const fit = boxWidth > 0 ? Math.min(boxWidth / fullW, PLAN_HEIGHT / fullH) : 0;
  const scale = fit * zoom;
  const onLayout = (event: LayoutChangeEvent) => setBoxWidth(event.nativeEvent.layout.width);

  return (
    <Card className="gap-[8px] p-[8px]">
      <View
        onLayout={onLayout}
        style={{ height: PLAN_HEIGHT }}
        accessible
        accessibilityLabel={M.canvasLabel(name)}
        accessibilityHint={M.disclaimer}
      >
        {scale > 0 ? (
          <ScrollView nestedScrollEnabled contentContainerStyle={{ flexGrow: 1 }}>
            <ScrollView
              horizontal
              nestedScrollEnabled
              style={{ minHeight: PLAN_HEIGHT }}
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
      <View className="flex-row justify-end gap-[8px]" accessibilityLabel={M.zoomGroup}>
        <IconButton
          icon={ZoomOut}
          variant="outline"
          accessibilityLabel={M.zoomOut}
          disabled={zoom <= 1}
          onPress={() => setZoom((z) => Math.max(1, z / ZOOM_STEP))}
        />
        <IconButton
          icon={Maximize2}
          variant="outline"
          accessibilityLabel={M.zoomReset}
          disabled={zoom === 1}
          onPress={() => setZoom(1)}
        />
        <IconButton
          icon={ZoomIn}
          variant="outline"
          accessibilityLabel={M.zoomIn}
          disabled={zoom >= ZOOM_MAX}
          onPress={() => setZoom((z) => Math.min(ZOOM_MAX, z * ZOOM_STEP))}
        />
      </View>
    </Card>
  );
}
