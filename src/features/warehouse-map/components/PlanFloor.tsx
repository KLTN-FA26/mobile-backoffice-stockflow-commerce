import { G, Line, Rect, Text as SvgText } from "react-native-svg";

import { WAREHOUSE_MAP_LIMITS as LIMITS } from "@/constants";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { gridStops, LINE, RULER_TEXT } from "./plan-geometry";

/**
 * The warehouse floor on the 2D plan (web `MapFloor`): floor fill, a faint 1 m grid with stronger 5 m lines, the frame,
 * and a metre ruler every 5 m along the top and left edges. Not touchable (tapping the floor selects nothing).
 */
export function PlanFloor({ width, height }: { width: number; height: number }) {
  const c = useThemeColors();
  const major = (value: number) => value % LIMITS.gridMajor === 0;
  const grid = (value: number) => ({
    stroke: c["border-default"],
    strokeWidth: major(value) ? LINE.thin : LINE.thin / 2,
    strokeOpacity: major(value) ? 0.9 : 0.45,
  });
  return (
    <G pointerEvents="none">
      <Rect width={width} height={height} rx={0.3} fill={c["bg-subtle"]} />
      {gridStops(width, LIMITS.gridMinor).map((x) => (
        <Line key={`gx${x}`} x1={x} x2={x} y1={0} y2={height} {...grid(x)} />
      ))}
      {gridStops(height, LIMITS.gridMinor).map((y) => (
        <Line key={`gy${y}`} x1={0} x2={width} y1={y} y2={y} {...grid(y)} />
      ))}
      <Rect
        width={width}
        height={height}
        rx={0.3}
        fill="none"
        stroke={c["border-strong"]}
        strokeWidth={LINE.base}
      />
      {[0, ...gridStops(width + 1e-9, LIMITS.gridMajor)].map((x) => (
        <SvgText
          key={`rx${x}`}
          x={x}
          y={-0.35}
          fontSize={RULER_TEXT}
          textAnchor="middle"
          fill={c["ink-tertiary"]}
        >
          {String(x)}
        </SvgText>
      ))}
      {gridStops(height + 1e-9, LIMITS.gridMajor).map((y) => (
        <SvgText
          key={`ry${y}`}
          x={-0.35}
          y={y + RULER_TEXT / 3}
          fontSize={RULER_TEXT}
          textAnchor="end"
          fill={c["ink-tertiary"]}
        >
          {String(y)}
        </SvgText>
      ))}
    </G>
  );
}
