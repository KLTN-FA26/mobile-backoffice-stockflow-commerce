import { useState } from "react";
import { View } from "react-native";

import { MOVE_MOBILE_LABELS as ML, MOVE_MOBILE_LIMITS } from "@/constants/mobile/move";
import { MOVE_LABELS as L } from "@/constants/move";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { Card, SearchField } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { useCartonSearch } from "../queries";
import { normalizeLpn } from "../selectors";
import { cartonSearchParams, cartonsInWarehouse } from "../selectors-mobile";

import type { Carton } from "../types";

export type MoveCartonFinderProps = {
  prefix: string;
  added: ReadonlySet<string>;
  disabled: boolean;
  onAdd: (carton: Carton) => void;
};

/**
 * Find cartons before scanning (docs 11 §4.1 step 1; web `CartonFinder`): a SKU shows where its cartons are, a location
 * code of the warehouse what it holds. In-stock cartons of this warehouse only; one held for an order cannot be added.
 */
export function MoveCartonFinder({ prefix, added, disabled, onAdd }: MoveCartonFinderProps) {
  const [term, setTerm] = useState("");
  const query = cartonSearchParams(
    useDebouncedValue(term, MOVE_MOBILE_LIMITS.searchDebounceMs),
    prefix,
  );
  const cartons = useCartonSearch(query, true);
  const rows = cartons.data ? cartonsInWarehouse(cartons.data.items, prefix) : [];

  return (
    <View className="gap-[8px]">
      <Text weight="semibold" className="pt-[12px]">
        {ML.finderTitle}
      </Text>
      <SearchField value={term} onChangeText={setTerm} placeholder={ML.finderSearch} />
      <Text variant="meta" tone="tertiary">
        {cartons.isFetching
          ? ML.finderLoading
          : cartons.isError
            ? ML.finderUnavailable
            : cartons.isSuccess && rows.length === 0
              ? ML.finderEmpty
              : ML.finderHelp}
      </Text>
      {rows.map((carton) => {
        const isAdded = added.has(normalizeLpn(carton.lpn));
        const held = carton.reserved > 0;
        return (
          <Card key={carton.lpn} className="flex-row items-center gap-[12px] p-[12px]">
            <View className="min-w-0 flex-1 gap-[2px]">
              <Text weight="semibold" mono>
                {carton.lpn}
              </Text>
              <Text variant="meta" tone="secondary">
                {`${carton.sku} · ${carton.lotNumber ?? L.missing} · ${L.onHand}: ${carton.onHand}`}
              </Text>
              <Text variant="meta" tone="tertiary">
                {held ? ML.finderHeld : `${L.currentLocation}: ${carton.locationCode ?? L.missing}`}
              </Text>
            </View>
            <Button
              size="sm"
              variant="secondary"
              label={isAdded ? ML.finderAdded : ML.finderAdd}
              accessibilityLabel={`${isAdded ? ML.finderAdded : ML.finderAdd} ${carton.lpn}`}
              disabled={disabled || isAdded || held}
              onPress={() => onAdd(carton)}
            />
          </Card>
        );
      })}
      {cartons.data?.hasNext ? note(ML.finderTruncated) : null}
    </View>
  );
}

function note(text: string) {
  return (
    <Text variant="meta" tone="tertiary">
      {text}
    </Text>
  );
}
