import { Circle, G, Line, Rect, Text as SvgText } from "react-native-svg";

import {
  AREA_TYPE,
  AREA_TYPE_LABELS,
  BOUNDARY_TYPE,
  LOCATION_STATUS,
  UI_LABELS,
} from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { statusLabelVi, toneOf } from "@/lib/status-map";
import { FONT_FAMILY } from "@/lib/tokens";

import { boxOf } from "../selectors";

import { fitLabel, LABEL_SIZE, LINE, TONE_TOKEN } from "./plan-geometry";

import type { Boundary, LayoutArea } from "../types";

/** Text inset inside an area (m). */
const INSET = 0.4;

/**
 * Status dot on the top-right corner of a shelf / area — only when NOT in use (web `StatusMarker`), coloured by
 * `effectiveStatus` (BR-16) on the same tone scale as `<StatusDot>`.
 */
export function StatusMarker({ status, x, y }: { status: string; x: number; y: number }) {
  const c = useThemeColors();
  if (status === LOCATION_STATUS.ACTIVE) return null;
  return (
    <Circle
      cx={x}
      cy={y}
      r={0.32}
      fill={c[TONE_TOKEN[toneOf(status)]]}
      stroke={c["bg-surface"]}
      strokeWidth={LINE.base}
    />
  );
}

/**
 * An area on the floor (web `AreaShape`): rounded block with a thin dashed edge; storage areas light, NON_STORAGE
 * (offices…) grey — not a stock location (BR-11). Code and type at the top-left, the type line hidden on a low area.
 */
export function PlanArea({
  area,
  selected,
  onSelect,
}: {
  area: LayoutArea;
  selected: boolean;
  onSelect: () => void;
}) {
  const c = useThemeColors();
  const box = boxOf(area.footprint);
  const inactive = area.status === LOCATION_STATUS.INACTIVE;
  const storage = area.type !== AREA_TYPE.NON_STORAGE;
  const code = fitLabel(area.code, box.w - INSET, box.h);
  const typeSize = Math.min(LABEL_SIZE * 0.8, (code?.size ?? 0) * 0.85);
  const showType = code !== null && box.h > code.size + typeSize * 1.6 + INSET * 2;
  return (
    <G
      onPress={onSelect}
      accessibilityLabel={`${UI_LABELS.warehouseMap.panel.area} ${area.code} ${area.name} — ${statusLabelVi(area.effectiveStatus, "location") ?? area.effectiveStatus}${selected ? ` · ${MOBILE_LABELS.warehouseMap.selected}` : ""}`}
      opacity={inactive ? 0.45 : 1}
    >
      {selected ? (
        <Rect
          x={box.x - 0.25}
          y={box.y - 0.25}
          width={box.w + 0.5}
          height={box.h + 0.5}
          rx={0.4}
          fill={c["dot-info"]}
          fillOpacity={0.12}
          stroke={c["dot-info"]}
          strokeWidth={LINE.bold}
        />
      ) : null}
      <Rect
        x={box.x}
        y={box.y}
        width={box.w}
        height={box.h}
        rx={0.25}
        fill={storage ? c["bg-surface"] : c["bg-muted"]}
        stroke={c["border-strong"]}
        strokeWidth={LINE.base}
        strokeDasharray="0.45 0.3"
      />
      {code ? (
        <SvgText
          x={box.x + INSET}
          y={box.y + INSET + code.size}
          fontSize={code.size}
          fontFamily={FONT_FAMILY.monoSemibold}
          fill={c["ink-primary"]}
        >
          {area.code}
        </SvgText>
      ) : null}
      {code && showType ? (
        <SvgText
          x={box.x + INSET}
          y={box.y + INSET + code.size + typeSize * 1.5}
          fontSize={typeSize}
          fill={c["ink-tertiary"]}
        >
          {AREA_TYPE_LABELS[area.type]}
        </SvgText>
      ) : null}
      <StatusMarker status={area.effectiveStatus} x={box.x + box.w} y={box.y} />
    </G>
  );
}

/**
 * Wall: thick round-capped grey stroke. Door: dashed stroke with a dot at each end — info when open, warning when closed
 * (BoundaryResponse.operationalStatus). Not touchable.
 */
export function PlanBoundary({ boundary }: { boundary: Boundary }) {
  const c = useThemeColors();
  const door = boundary.type === BOUNDARY_TYPE.DOOR;
  const doorColor = boundary.operationalStatus === "CLOSED" ? c["dot-warning"] : c["dot-info"];
  const ends = [
    [boundary.startX, boundary.startY],
    [boundary.endX, boundary.endY],
  ] as const;
  return (
    <G pointerEvents="none">
      <Line
        x1={boundary.startX}
        y1={boundary.startY}
        x2={boundary.endX}
        y2={boundary.endY}
        stroke={door ? doorColor : c["ink-secondary"]}
        strokeWidth={door ? LINE.wall * 0.8 : LINE.wall}
        strokeDasharray={door ? "0.5 0.3" : undefined}
        strokeLinecap="round"
      />
      {door
        ? ends.map(([x, y]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={0.2} fill={doorColor} />)
        : null}
    </G>
  );
}
