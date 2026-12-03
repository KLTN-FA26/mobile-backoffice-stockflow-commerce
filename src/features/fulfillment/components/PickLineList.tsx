import { useEffect, useRef } from "react";
import { View } from "react-native";

import { PICK_LINE_LABELS as L } from "@/constants";

import { classifyLoadError } from "@/lib/api/load-error";

import { Card, LoadErrorState, StatusDot } from "@/components/shared";
import { Button, Skeleton, Text } from "@/components/ui";

import { isConfirmableLine } from "../pick-line-lifecycle";
import { sameScannedCode } from "../pick-line-selectors";
import { openLinesAt } from "../pick-scan";

import type { PickLine } from "../types";

const SCROLL_GAP = 8;

export type PickLineListProps = {
  lines: readonly PickLine[] | undefined;
  error: unknown;
  onRetry: () => void;
  activeLineId?: string;
  /** The bin the worker stands at (PICK-FAST-0303; "" = none yet): its open lines are lit, lines no longer open are dimmed. Absent = plain list. */
  binCode?: string | null;
  /** Asked to scroll its scroll view (content y) to the bin's first open line when the bin changes. */
  onScrollTo?: (y: number) => void;
  /** Set = the user may pick another open line to work on. */
  onSelect?: (lineId: string) => void;
  /** Lines with their own action (web `pickLineAction`: a staged carton reported short, docs 20 §4.9). */
  canShort?: (line: PickLine) => boolean;
  onShort?: (lineId: string) => void;
};

/** The task's lines in walking order (web `PickLinesSection` table → cards); tap an open line to work on it. */
export function PickLineList({
  lines,
  error,
  onRetry,
  activeLineId,
  binCode,
  onScrollTo,
  onSelect,
  canShort,
  onShort,
}: PickLineListProps) {
  // Positions come from `onLayout` (a line's, relative to the list; the list's, to the scroll content)
  const listY = useRef(0);
  const lineY = useRef(new Map<string, number>());
  const latest = useRef({ lines, onScrollTo });
  useEffect(() => {
    latest.current = { lines, onScrollTo };
  });
  useEffect(() => {
    // Only a new bin scrolls the station
    const first = openLinesAt(latest.current.lines ?? [], binCode ?? null)[0];
    const y = first ? lineY.current.get(first.lineId) : undefined;
    if (y !== undefined) latest.current.onScrollTo?.(Math.max(0, listY.current + y - SCROLL_GAP));
  }, [binCode]);

  const lit = (line: PickLine) =>
    line.lineId === activeLineId ||
    (!!binCode && isConfirmableLine(line) && sameScannedCode(line.locationCode, binCode));

  return (
    <View className="gap-[8px]" onLayout={(e) => (listY.current = e.nativeEvent.layout.y)}>
      <Text weight="semibold" className="pt-[12px]">
        {L.sectionTitle}
      </Text>
      {error && !lines ? (
        <LoadErrorState kind={classifyLoadError(error)} onRetry={onRetry} />
      ) : !lines ? (
        <Skeleton className="h-[96px] rounded-lg" />
      ) : lines.length === 0 ? (
        <Text variant="meta" tone="tertiary">
          {L.noLines}
        </Text>
      ) : (
        lines.map((line) => (
          <Card
            key={line.lineId}
            onLayout={(e) => lineY.current.set(line.lineId, e.nativeEvent.layout.y)}
            className={`flex-row items-center gap-[12px] p-[16px] ${lit(line) ? "border-2 border-brand" : ""} ${binCode !== undefined && !isConfirmableLine(line) ? "opacity-60" : ""}`}
          >
            <View className="min-w-0 flex-1 gap-[2px]">
              <View className="flex-row items-center justify-between gap-[8px]">
                <Text weight="semibold" mono>{`#${line.sequenceNo} · ${line.locationCode}`}</Text>
                <StatusDot domain="pick" status={line.status} />
              </View>
              <Text variant="meta" tone="secondary">
                {[line.lpn, line.sku, line.lotNumber ? L.lot(line.lotNumber) : null]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
            {onShort && canShort?.(line) ? (
              <Button
                size="sm"
                variant="secondary"
                label={L.shortAction}
                onPress={() => onShort(line.lineId)}
              />
            ) : null}
            {onSelect && isConfirmableLine(line) && line.lineId !== activeLineId ? (
              <Button
                size="sm"
                variant="secondary"
                label={L.select}
                accessibilityLabel={L.selectLine(line.sequenceNo)}
                onPress={() => onSelect(line.lineId)}
              />
            ) : null}
          </Card>
        ))
      )}
    </View>
  );
}
