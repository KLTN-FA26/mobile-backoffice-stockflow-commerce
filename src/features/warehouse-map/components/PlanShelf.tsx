import { G, Line, Rect, Text as SvgText } from "react-native-svg";

import { LOCATION_STATUS, UI_LABELS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { statusLabelVi } from "@/lib/status-map";
import { FONT_FAMILY } from "@/lib/tokens";

import { boxOf, planLevel, shelfTransform } from "../selectors";

import { StatusMarker } from "./PlanShapes";
import { fitLabel, LINE } from "./plan-geometry";

import type { LayoutShelf } from "../types";

const P = UI_LABELS.warehouseMap.panel;
const statusText = (status: string) => statusLabelVi(status, "location") ?? status;

/**
 * A shelf on the plan (web `ShelfShape`): rounded block in its zone colour (BE data), the bin grid of the lowest level,
 * a bold edge on each pick face, the code fitted to the box (vertical on a standing shelf), and a corner dot when the
 * shelf is not in use. Levels are height, so they are not stacked on the plan.
 */
export function PlanShelf({
  shelf,
  zoneColor,
  selected,
  onSelect,
}: {
  shelf: LayoutShelf;
  zoneColor?: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const c = useThemeColors();
  const { tx, ty, deg } = shelfTransform(shelf.footprint);
  const { width: w, length: l } = shelf.footprint;
  const box = boxOf(shelf.footprint);
  const inactive = shelf.status === LOCATION_STATUS.INACTIVE;
  const label = fitLabel(shelf.code, box.w, box.h);
  const faces = shelf.pickFaces;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const face = (key: string, x1: number, y1: number, x2: number, y2: number) => (
    <Line
      key={key}
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={c["ink-secondary"]}
      strokeWidth={LINE.bold}
      strokeLinecap="round"
    />
  );
  return (
    <G
      onPress={onSelect}
      // react-native-svg drops accessibilityState: the selection is said in the label
      accessibilityLabel={`${P.shelf} ${shelf.code} — ${statusText(shelf.effectiveStatus)}${selected ? ` · ${MOBILE_LABELS.warehouseMap.selected}` : ""}`}
      opacity={inactive ? 0.45 : 1}
    >
      {selected ? (
        <Rect
          x={box.x - 0.25}
          y={box.y - 0.25}
          width={box.w + 0.5}
          height={box.h + 0.5}
          rx={0.3}
          fill={c["dot-info"]}
          fillOpacity={0.12}
          stroke={c["dot-info"]}
          strokeWidth={LINE.bold}
        />
      ) : null}
      <G transform={`translate(${tx} ${ty}) rotate(${deg})`}>
        <Rect
          width={w}
          height={l}
          rx={0.12}
          fill={zoneColor ?? c["bg-muted"]}
          fillOpacity={zoneColor ? 0.22 : 1}
          stroke={zoneColor ?? c["border-strong"]}
          strokeWidth={LINE.base}
          strokeDasharray={inactive ? "0.4 0.3" : undefined}
        />
        {planLevel(shelf)?.bins.map((bin) => (
          <Rect
            key={bin.id}
            x={bin.footprint.x}
            y={bin.footprint.y}
            width={bin.footprint.width}
            height={bin.footprint.length}
            fill="none"
            stroke={c["border-strong"]}
            strokeOpacity={0.7}
            strokeWidth={LINE.thin}
          />
        ))}
        {faces.north ? face("n", 0, 0, w, 0) : null}
        {faces.south ? face("s", 0, l, w, l) : null}
        {faces.west ? face("w", 0, 0, 0, l) : null}
        {faces.east ? face("e", w, 0, w, l) : null}
      </G>
      {label ? (
        <SvgText
          x={cx}
          y={cy + label.size / 3}
          fontSize={label.size}
          fontFamily={FONT_FAMILY.monoSemibold}
          textAnchor="middle"
          transform={label.vertical ? `rotate(-90 ${cx} ${cy})` : undefined}
          fill={c["ink-primary"]}
        >
          {shelf.code}
        </SvgText>
      ) : null}
      <StatusMarker status={shelf.effectiveStatus} x={box.x + box.w} y={box.y} />
    </G>
  );
}
