import { Circle, G, Rect, Text as SvgText } from "react-native-svg";

import { UI_LABELS } from "@/constants";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { routeMarkerPoint } from "../route-line";

import type { RouteBinTarget, RouteMapStop, RouteStopState } from "../route-line";
import type { ColorToken } from "@/lib/tokens";

const R = UI_LABELS.warehouseMap.route;

/** Web `RouteStopMarker`: done green, the next one solid blue, the rest blue rings. */
const DOT: Record<RouteStopState, { fill: ColorToken; stroke: ColorToken; text: ColorToken }> = {
  done: { fill: "dot-positive", stroke: "bg-surface", text: "ink-inverse" },
  next: { fill: "dot-info", stroke: "bg-surface", text: "ink-inverse" },
  todo: { fill: "bg-surface", stroke: "dot-info", text: "ink-primary" },
};
/** The bin to fill sits on a zone-coloured shelf: strong fills, or it disappears into the shelf (web comment). */
const BIN: Record<
  RouteStopState,
  { fill: ColorToken; stroke: ColorToken; fillOpacity: number; stroke_: number }
> = {
  done: { fill: "dot-positive", stroke: "dot-positive", fillOpacity: 0.6, stroke_: 0.2 },
  next: { fill: "dot-info", stroke: "ink-primary", fillOpacity: 0.9, stroke_: 0.3 },
  todo: { fill: "dot-info", stroke: "dot-info", fillOpacity: 0.4, stroke_: 0.35 },
};

/**
 * One stop (web `RouteStopMarker`): the bin to fill on its shelf (when it is a bin) and a small numbered dot in the aisle
 * beside it; `dx` moves the dot sideways when two stops share a standing point.
 */
export function RouteStopMarker({
  stop,
  bin,
  mark,
}: {
  stop: RouteMapStop & { dx: number };
  bin: RouteBinTarget | null;
  mark: number;
}) {
  const c = useThemeColors();
  const r = stop.state === "next" ? mark * 1.15 : mark;
  const at = routeMarkerPoint(stop, bin?.center ?? null, r * 1.1);
  const cx = at.x + stop.dx;
  const dot = DOT[stop.state];
  const fill = BIN[stop.state];
  return (
    <G accessibilityLabel={R.stop(stop.sequence, stop.locationCode, stop.state)}>
      {bin ? (
        <Rect
          transform={bin.transform}
          x={bin.x}
          y={bin.y}
          width={bin.width}
          height={bin.height}
          rx={0.1}
          fill={c[fill.fill]}
          fillOpacity={fill.fillOpacity}
          stroke={c[fill.stroke]}
          strokeWidth={mark * fill.stroke_}
        />
      ) : null}
      <Circle
        cx={cx}
        cy={at.y}
        r={r}
        fill={c[dot.fill]}
        stroke={c[dot.stroke]}
        strokeWidth={mark * 0.25}
      />
      <SvgText
        x={cx}
        y={at.y + r * 0.42}
        fontSize={r * 1.25}
        fontWeight="600"
        textAnchor="middle"
        fill={c[dot.text]}
      >
        {String(stop.sequence)}
      </SvgText>
    </G>
  );
}
