import { FlashList } from "@shopify/flash-list";
import { useState } from "react";
import { View } from "react-native";

import { UI_LABELS, WAREHOUSE_STATUS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { classifyLoadError } from "@/lib/api/load-error";

import { useBottomClearance } from "@/components/mobile/use-bottom-clearance";
import { DetailSkeleton, LoadErrorState, SearchField } from "@/components/shared";
import { Switch, Text } from "@/components/ui";

import { locateCode } from "../focus";
import { placeRows } from "../place-list";
import { useWarehouseLayout } from "../queries";
import { inactiveCount, isLayoutEmpty, withoutInactive } from "../selectors";

import { MapFocusCard } from "./MapFocusCard";
import { MapPlan } from "./MapPlan";
import { PlaceRowCard } from "./PlaceRowCard";
import { PlaceSheet } from "./PlaceSheet";

import type { PlaceRow } from "../place-list";

const M = UI_LABELS.warehouseMap.map;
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
export function WarehouseMapBody({
  warehouseId,
  focus = "",
}: {
  warehouseId: string;
  focus?: string;
}) {
  const layout = useWarehouseLayout(warehouseId);
  const clearance = useBottomClearance();
  const [showInactive, setShowInactive] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The bin to open with the place: only when the place was opened from the focus card
  const [openBin, setOpenBin] = useState<string | null>(null);
  const open = (id: string, bin: string | null = null) => {
    setOpenBin(bin);
    setSelectedId(id);
  };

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
  const target = focus.trim() ? locateCode(data, focus) : null;

  const header = (
    <View className="gap-[12px] pb-[12px]">
      {focus.trim() ? (
        <MapFocusCard
          code={focus}
          target={target}
          onOpen={() => (target ? open(target.placeId, target.bin) : undefined)}
        />
      ) : null}
      {data.warehouse.status === WAREHOUSE_STATUS.INACTIVE ? (
        <Note tone="warning" text={M.inactiveWarehouse} />
      ) : null}
      {isLayoutEmpty(data) ? <Note text={M.emptyLayout} /> : null}
      <MapPlan
        layout={shown}
        selectedId={selectedId}
        focusId={target?.placeId ?? null}
        onSelect={(id) => open(id)}
      />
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
    <PlaceRowCard item={item} onPress={() => open(item.id)} />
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
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + clearance }}
        keyboardShouldPersistTaps="handled"
      />
      {selected ? (
        <PlaceSheet
          key={selected.id}
          place={selected}
          zones={data.zones}
          initialBin={openBin}
          onClose={() => {
            setSelectedId(null);
            setOpenBin(null);
          }}
        />
      ) : null}
    </>
  );
}
