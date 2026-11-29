import { useState } from "react";
import { View } from "react-native";

import { PUTAWAY_DETAIL_LABELS as D } from "@/constants";

import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { freeVolumeText, freeWeightText } from "../selectors";

import type { PutawayTask } from "../types";

/** Three bins show at first (the best on top); the rest behind "Xem thêm", as on web. */
const VISIBLE = 3;

function free(value: string | null, unit: (value: string) => string): string {
  return value === null ? D.unlimited : unit(value);
}

export type PutawaySuggestionListProps = {
  task: PutawayTask;
  selected: string | null;
  /** Absent = read only (no permission, done or closed): no "Chọn". */
  onChoose?: (code: string) => void;
};

/**
 * Suggested bins (docs 05 §4.3, web `PutawaySuggestionsSection`): up to 10, ranked by group with the reason and the
 * room left — no score. None → the warehouse OVERFLOW area (BR-13), or a note that there is none.
 */
export function PutawaySuggestionList({ task, selected, onChoose }: PutawaySuggestionListProps) {
  const [expanded, setExpanded] = useState(false);
  if (task.status === "DONE") return null;
  const all = task.suggestions;
  const shown = expanded
    ? all
    : all.filter((s, index) => index < VISIBLE || s.locationCode === selected);
  const hidden = all.length - shown.length;

  if (all.length === 0) {
    return (
      <Card className="gap-[8px] p-[16px]">
        <Text weight="semibold">{D.noSuggestion}</Text>
        <Text variant="meta" tone="secondary">
          {task.overflowLocationCodes.length > 0 ? D.overflowHint : D.noOverflow}
        </Text>
        {task.overflowLocationCodes.map((code) => (
          <Button
            key={code}
            size="sm"
            variant="secondary"
            label={code}
            accessibilityLabel={D.chooseBin(code)}
            disabled={!onChoose}
            onPress={() => onChoose?.(code)}
          />
        ))}
      </Card>
    );
  }

  return (
    <View className="gap-[8px]">
      <Text weight="semibold" className="pt-[12px]">
        {D.suggestions}
      </Text>
      {shown.map((s, index) => (
        <Card key={s.locationCode} className="flex-row items-center gap-[12px] p-[16px]">
          <View className="min-w-0 flex-1 gap-[2px]">
            <Text weight="semibold" mono>
              {s.locationCode}
            </Text>
            <Text variant="meta" tone="secondary">
              {index === 0 ? `${D.best} · ${D.reason[s.reason]}` : D.reason[s.reason]}
            </Text>
            <Text variant="meta" tone="tertiary">
              {`${D.freeVolume}: ${free(freeVolumeText(s.freeVolumeM3), D.cubicMeters)} · ${D.freeWeight}: ${free(freeWeightText(s.freeWeightKg), D.kilograms)}`}
            </Text>
          </View>
          {onChoose ? (
            <Button
              size="sm"
              variant={selected === s.locationCode ? "primary" : "secondary"}
              label={selected === s.locationCode ? D.chosen : D.choose}
              accessibilityLabel={D.chooseBin(s.locationCode)}
              onPress={() => onChoose(s.locationCode)}
            />
          ) : null}
        </Card>
      ))}
      {all.length > VISIBLE ? (
        <Button
          variant="ghost"
          label={expanded ? D.seeLess : D.seeMore(hidden)}
          onPress={() => setExpanded((value) => !value)}
        />
      ) : null}
    </View>
  );
}
