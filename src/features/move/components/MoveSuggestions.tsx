import { View } from "react-native";

import { MOVE_MOBILE_LABELS as ML } from "@/constants/mobile/move";
import { MOVE_LABELS as L, MOVE_SUGGESTION_LIST_LABELS as S } from "@/constants/move";

import { Card } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { suggestionItems } from "../selectors";

import type { BinSuggestions } from "../types";

export type MoveSuggestionsProps = {
  hasCartons: boolean;
  data: BinSuggestions | undefined;
  isLoading: boolean;
  isError: boolean;
  /** The chosen destination (upper case). */
  value: string;
  disabled: boolean;
  onChoose: (code: string) => void;
};

function note(text: string) {
  return (
    <Text variant="meta" tone="tertiary">
      {text}
    </Text>
  );
}

/**
 * Suggested bins for the whole list (BE issue 412, docs 11 BR-10; web `BinSuggestions`): ranked as for putaway, with
 * the reason and the room left; none → the OVERFLOW areas. A guide only: never blocks the send.
 */
export function MoveSuggestions(props: MoveSuggestionsProps) {
  const { data, value, disabled, onChoose } = props;
  if (!props.hasCartons) return note(ML.suggestionsIdle);
  if (props.isLoading) return note(L.suggestionsLoading);
  if (props.isError || !data) return note(L.suggestionsUnavailable);
  if (data.suggestions.length === 0) {
    return (
      <View className="gap-[8px]">
        {note(ML.suggestionsNone)}
        {data.overflowAreas.length > 0 ? note(L.suggestionsOverflow) : null}
        {data.overflowAreas.map((code) => (
          <Button
            key={code}
            size="sm"
            variant={code === value ? "primary" : "secondary"}
            label={code}
            accessibilityLabel={ML.chooseOverflow(code)}
            disabled={disabled}
            onPress={() => onChoose(code)}
          />
        ))}
      </View>
    );
  }
  return (
    <View className="gap-[8px]">
      {note(ML.suggestionsHint)}
      {suggestionItems(data.suggestions).map((item) => (
        <Card key={item.locationCode} className="flex-row items-center gap-[12px] p-[12px]">
          <View className="min-w-0 flex-1 gap-[2px]">
            <Text weight="semibold" mono>
              {item.locationCode}
            </Text>
            <Text variant="meta" tone="tertiary">
              {`${item.reason} · ${S.freeVolume}: ${item.freeVolume ?? S.unlimited} · ${S.freeWeight}: ${item.freeWeight ?? S.unlimited}`}
            </Text>
          </View>
          <Button
            size="sm"
            variant={item.locationCode === value ? "primary" : "secondary"}
            label={item.locationCode === value ? S.chosen : S.choose}
            accessibilityLabel={S.chooseBin(item.locationCode)}
            disabled={disabled}
            onPress={() => onChoose(item.locationCode)}
          />
        </Card>
      ))}
    </View>
  );
}
