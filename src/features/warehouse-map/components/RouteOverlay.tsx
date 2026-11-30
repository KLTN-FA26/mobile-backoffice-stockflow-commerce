import { Circle, G, Polyline, Rect } from "react-native-svg";

import { UI_LABELS } from "@/constants";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { routeBinTarget, routeLine, routeOrigin } from "../route-line";

import { RouteStopMarker } from "./RouteStopMarker";

import type { RouteMapPath } from "../route-line";
import type { LayoutShelf } from "../types";

const R = UI_LABELS.warehouseMap.route;
/** Web: the plan is drawn in metres, so strokes scale with the warehouse — 1/60 of its long side. */
const unitFor = (mapExtent: number) => Math.max(0.5, mapExtent / 60);
const SIZE = { halo: 0.35, stroke: 0.18, dash: 0.8, gap: 0.5, mark: 0.5 } as const;

/** Moves points sharing coordinates sideways, in order of appearance (web `spread`). */
function spread<T extends { x: number; y: number }>(points: readonly T[], nudge: number) {
  const seen = new Map<string, number>();
  return points.map((point) => {
    const key = `${point.x},${point.y}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    return { ...point, dx: count * nudge };
  });
}

/**
 * The putaway trip's route over the 2D plan (web `RouteOverlay`, docs 05 §4.5 step 14): the path the BE worked out for
 * each leg around shelves, walls and closed doors, in the BE's order (BR-17), a straight line where it found none; each
 * stop fills its bin on the shelf and gets a numbered dot, matching the stop list. Draws only: taps reach the plan.
 */
export function RouteOverlay({
  path,
  mapExtent,
  shelves = [],
}: {
  path: RouteMapPath;
  mapExtent: number;
  shelves?: readonly Pick<LayoutShelf, "footprint" | "levels">[];
}) {
  const c = useThemeColors();
  const unit = unitFor(mapExtent);
  const mark = unit * SIZE.mark;
  const stops = spread(path.stops, mark * 2.4);
  const points = routeLine(path)
    .map((p) => `${p.x},${p.y}`)
    .join(" ");
  const origin = routeOrigin(path);
  const line = { strokeLinejoin: "round", strokeLinecap: "round", fill: "none" } as const;
  return (
    <G pointerEvents="none">
      {points.includes(" ") ? (
        <>
          <Polyline
            points={points}
            stroke={c["bg-surface"]}
            strokeWidth={unit * SIZE.halo}
            {...line}
          />
          <Polyline
            points={points}
            stroke={c["dot-info"]}
            strokeWidth={unit * SIZE.stroke}
            strokeDasharray={[unit * SIZE.dash, unit * SIZE.gap]}
            {...line}
          />
        </>
      ) : null}
      {path.start ? (
        <Rect
          accessibilityLabel={R.start(path.start.locationCode)}
          x={path.start.x - mark * 1.1}
          y={path.start.y - mark * 1.1}
          width={mark * 2.2}
          height={mark * 2.2}
          rx={0.15}
          fill={c["ink-primary"]}
          stroke={c["bg-surface"]}
          strokeWidth={mark * 0.25}
        />
      ) : null}
      {origin ? (
        <Circle
          accessibilityLabel={R.origin(origin.locationCode)}
          cx={origin.x}
          cy={origin.y}
          r={mark * 0.8}
          fill={c["bg-surface"]}
          stroke={c["ink-primary"]}
          strokeWidth={mark * 0.35}
        />
      ) : null}
      {stops.map((stop) => (
        <RouteStopMarker
          key={stop.sequence}
          stop={stop}
          bin={routeBinTarget(shelves, stop.locationCode)}
          mark={mark}
        />
      ))}
    </G>
  );
}
