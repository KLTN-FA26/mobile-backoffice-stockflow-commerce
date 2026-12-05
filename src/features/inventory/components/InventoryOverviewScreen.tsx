import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { INVENTORY_OVERVIEW_PERMISSIONS as P } from "@/constants";
import { INVENTORY_LABELS as L } from "@/constants/inventory";
import { INVENTORY_MOBILE_LABELS as IM } from "@/constants/mobile/inventory";

import { useListParams } from "@/hooks/use-list-params";
import { useCan } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card, EmptyStateNoData } from "@/components/shared";
import { Text } from "@/components/ui";

import { stockLevelsInput } from "../stock-schemas";

import { ReservationCards } from "./ReservationCards";
import { StockLevelCards } from "./StockLevelCards";

/**
 * `warehouse/inventory` — stock of one SKU (web `InventoryOverview`): an exact SKU, upper-cased, sent only on submit;
 * stock per warehouse and the SKU's holds, each only with its own read code (no request sent and then hidden). The SKU
 * sits in the route (`?sku=`) so the lookup deep-links. UI-only — Backend phải re-check (InventoryController).
 */
export function InventoryOverviewScreen() {
  const canStock = useCan(P.stockRead);
  const canHolds = useCan(P.reservationRead);
  const list = useListParams({ sku: "" });
  const [error, setError] = useState<string | null>(null);
  const canGoBack = useCanGoBack();
  // A link's SKU goes through the same check as a typed one; a refused value reads as none.
  const linked = stockLevelsInput.safeParse({ sku: list.params.sku });
  const sku = linked.success ? linked.data.sku : "";

  const submit = (raw: string) => {
    const parsed = stockLevelsInput.safeParse({ sku: raw });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? IM.skuLookup);
    setError(null);
    list.setParam("sku", parsed.data.sku);
  };

  return (
    <View className="flex-1">
      <ScreenHeader title={L.overviewTitle} onBack={canGoBack ? () => router.back() : undefined} />
      {!canStock && !canHolds ? (
        <Card className="mx-[16px] gap-[4px] p-[16px]">
          <Text weight="semibold">{L.denied}</Text>
          <Text tone="secondary">{L.deniedDescription}</Text>
        </Card>
      ) : (
        <StationScroll
          contentContainerClassName="gap-[12px] px-[16px] pt-[8px]"
          keyboardShouldPersistTaps="handled"
        >
          <Card className="gap-[8px] border-2 border-brand p-[16px]">
            <ScanField
              label={IM.skuLookup}
              placeholder={IM.skuPlaceholder}
              onSubmit={submit}
              normalize={(code) => code.toUpperCase()}
              feedback={error ? { tone: "danger", message: error } : null}
            />
            {sku ? <Text variant="meta" tone="secondary">{`${IM.skuLookup}: ${sku}`}</Text> : null}
          </Card>
          {sku === "" ? (
            <EmptyStateNoData title={IM.skuPrompt} description={IM.skuPromptDescription} />
          ) : (
            <>
              {canStock ? <StockLevelCards key={`stock:${sku}`} sku={sku} /> : null}
              {canHolds ? <ReservationCards key={`holds:${sku}`} sku={sku} /> : null}
            </>
          )}
        </StationScroll>
      )}
    </View>
  );
}
