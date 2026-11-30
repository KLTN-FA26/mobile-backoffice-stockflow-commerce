import { FlashList } from "@shopify/flash-list";
import { useState } from "react";
import { View } from "react-native";

import { AREA_TYPE_LABELS, UI_LABELS, WAREHOUSE_STATUS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { classifyLoadError } from "@/lib/api/load-error";

import {
  DetailSkeleton,
  LoadErrorState,
  RecordCard,
  SearchField,
  StatusDot,
} from "@/components/shared";
import { Switch, Text } from "@/components/ui";

import { placeRows } from "../place-list";
import { useWarehouseLayout } from "../queries";
import { inactiveCount, isLayoutEmpty, withoutInactive } from "../selectors";

import { MapPlan } from "./MapPlan";
import { PlaceSheet } from "./PlaceSheet";

import type { PlaceRow } from "../place-list";

const M = UI_LABELS.warehouseMap.map;
const P = UI_LABELS.warehouseMap.panel;
const W = MOBILE_LABELS.warehouseMap;

function Note({ text, tone = "secondary" }: { text: string; tone?: "secondary" | "warning" }) {
  return (
    <Text variant="meta" tone={tone}>
      {text}
    </Text>
  );
}

/**
 * One warehouse's map (web `WarehouseMapContent`, view only): the plan, then every shelf / area as a card — tap either to
 * open the place sheet. Places no longer in use are hidden by default (they hold no space — BR-07) with a switch to show
 * them, as on the web.
 */
export function WarehouseMapBody({ warehouseId }: { warehouseId: string }) {
  const layout = useWarehouseLayout(warehouseId);
  const [showInactive, setShowInactive] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (layout.isError && !layout.data)
    return (
      <LoadErrorState
        kind={classifyLoadError(layout.error)}
        onRetry={() => void layout.refetch()}
        retrying={layout.isRefetching}
      />
    );
  if (!layout.data) return <DetailSkeleton />;

  const data = layout.data;
  const shown = showInactive ? data : withoutInactive(data);
  const rows = placeRows(shown, query);
  const inactive = inactiveCount(data);
  const selected = placeRows(data).find((row) => row.id === selectedId) ?? null;

  const header = (
    <View className="gap-[12px] pb-[12px]">
      {data.warehouse.status === WAREHOUSE_STATUS.INACTIVE ? (
        <Note tone="warning" text={M.inactiveWarehouse} />
      ) : null}
      {isLayoutEmpty(data) ? <Note text={M.emptyLayout} /> : null}
      <MapPlan layout={shown} selectedId={selectedId} onSelect={setSelectedId} />
      <Note text={W.tapHint} />
      <Note text={M.disclaimer} />
      {inactive > 0 ? (
        <Switch
          label={M.showInactive(inactive)}
          value={showInactive}
          onValueChange={setShowInactive}
        />
      ) : null}
      <Text weight="semibold" className="pt-[12px]">
        {W.places}
      </Text>
      <SearchField value={query} onChangeText={setQuery} placeholder={W.searchPlaces} />
    </View>
  );

  const renderItem = ({ item }: { item: PlaceRow }) => (
    <View className="pb-[12px]">
      <RecordCard
        title={item.code}
        titleMono
        status={
          <StatusDot
            domain="location"
            status={item.kind === "shelf" ? item.shelf.effectiveStatus : item.area.effectiveStatus}
          />
        }
        subtitle={`${item.kind === "shelf" ? P.shelf : AREA_TYPE_LABELS[item.area.type]} · ${item.name}`}
        onPress={() => setSelectedId(item.id)}
      />
    </View>
  );

  return (
    <>
      <FlashList
        data={rows}
        keyExtractor={(row) => row.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={
          query.trim() ? (
            <Note text={W.noPlaceMatch} />
          ) : inactive > 0 && !showInactive ? (
            <Note text={W.allInactive} />
          ) : null
        }
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
      />
      {selected ? (
        <PlaceSheet
          key={selected.id}
          place={selected}
          zones={data.zones}
          onClose={() => setSelectedId(null)}
        />
      ) : null}
    </>
  );
}
