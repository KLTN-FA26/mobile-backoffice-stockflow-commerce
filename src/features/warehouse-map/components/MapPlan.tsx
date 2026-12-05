import { Fullscreen } from "lucide-react-native";
import { useState } from "react";

import { MOBILE_LABELS } from "@/constants/mobile";

import { Card } from "@/components/shared";
import { IconButton } from "@/components/ui";

import { MapFullscreen } from "./MapFullscreen";
import { MapZoomControls } from "./MapZoomControls";
import { PLAN_PINCH_TEST_ID, PlanCanvas } from "./PlanCanvas";

import type { WarehouseLayout } from "../types";
import type { ReactNode } from "react";

/** The plan box height on the phone (pt); the width is the card's. */
const PLAN_HEIGHT = 320;

/**
 * The 2D plan (web `MapCanvas2D`): SVG `viewBox` in metres, origin top-left like BE `Footprint`. Zoom 1 fits the whole
 * floor in the box; "+" / "−" zoom by steps and the box scrolls both ways (no hover / Ctrl-wheel on a phone). Tapping a
 * shelf or area selects it; the list under the map is the accessible way to pick (SVG shapes are not reachable by
 * VoiceOver / TalkBack, and a 1 m shelf is a few points wide at fit zoom). The plan also opens over the whole screen;
 * a place tapped there closes it, since what it selects (sheet, card) shows under the inline map.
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
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const canvas = { layout, lit, zoom, onZoom: setZoom, overlay };

  return (
    <Card className="gap-[8px] p-[8px]">
      <PlanCanvas {...canvas} onSelect={onSelect} style={{ height: PLAN_HEIGHT }} />
      <MapZoomControls
        zoom={zoom}
        onZoom={setZoom}
        leading={
          <IconButton
            icon={Fullscreen}
            variant="outline"
            accessibilityLabel={MOBILE_LABELS.warehouseMap.fullscreen}
            onPress={() => setFullscreen(true)}
          />
        }
      />
      {fullscreen ? (
        <MapFullscreen title={layout.warehouse.name} onClose={() => setFullscreen(false)}>
          <PlanCanvas
            {...canvas}
            onSelect={(id) => {
              setFullscreen(false);
              onSelect(id);
            }}
            style={{ flex: 1 }}
            pinchTestId={`${PLAN_PINCH_TEST_ID}-full`}
          />
          <MapZoomControls zoom={zoom} onZoom={setZoom} />
        </MapFullscreen>
      ) : null}
    </Card>
  );
}
