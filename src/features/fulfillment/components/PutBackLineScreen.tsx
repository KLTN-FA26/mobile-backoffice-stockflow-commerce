import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { PICK_LINE_LIMITS, PUT_BACK_LABELS as P, UI_LABELS } from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { classifyLoadError } from "@/lib/api/load-error";
import { useAuthStore, usePermissionChecker } from "@/lib/auth";
import { useWarehouseLocations } from "@/lib/references/warehouse-locations";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { ScanField } from "@/components/mobile/scan/ScanField";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import {
  Card,
  DetailSkeleton,
  InfoRow,
  LoadErrorState,
  SelectField,
  SelectSheet,
} from "@/components/shared";
import { Text } from "@/components/ui";

import { canPutBack, canViewPutBacks } from "../pick-line-lifecycle";
import { usePutBacks } from "../queries";

import { PutBackHints, PutBackLineGone } from "./PutBackHints";
import { usePutBack } from "./use-put-back";

import type { PutBackRow } from "../types";

function Form({ row, canAct, onDone }: { row: PutBackRow; canAct: boolean; onDone: () => void }) {
  const locations = useWarehouseLocations(row.warehouseId);
  const form = usePutBack(row, locations, onDone);
  const { putBack, lpn, setLpn, errors, setErrors, fallback, options, submit } = form;
  const locationCode = form.picked;
  const [picking, setPicking] = useState(false);
  const quarantine = row.quarantine === true;
  const alert = errors.lpn ?? errors.form;
  return (
    <>
      <ScrollView
        contentContainerClassName="gap-[12px] p-[16px]"
        keyboardShouldPersistTaps="handled"
      >
        <Text tone="secondary">
          {P.summary(row.pickedQty, row.sku, row.lotNumber, row.orderNumber, row.lpn)}
        </Text>
        <PutBackHints row={row} fallback={fallback} />
        <Card className="gap-[12px] border-2 border-brand p-[16px]">
          <SelectField
            label={quarantine ? P.quarantineLocation : P.location}
            valueText={locationCode || undefined}
            placeholder={quarantine ? P.quarantineLocationPlaceholder : P.locationPlaceholder}
            error={errors.locationCode}
            loading={locations.isPending}
            onPress={() => setPicking(true)}
          />
          <ScanField
            label={P.lpn}
            placeholder={P.lpnPlaceholder}
            hint={P.lpnHint}
            maxLength={PICK_LINE_LIMITS.lpnMax}
            onSubmit={(code) => {
              setLpn(code);
              setErrors((e) => ({ ...e, lpn: undefined }));
            }}
          />
          <InfoRow label={P.lpn} value={lpn || "—"} mono />
          {alert ? (
            <View accessible accessibilityRole="alert">
              <Text variant="meta" tone="danger">
                {alert}
              </Text>
            </View>
          ) : null}
        </Card>
      </ScrollView>
      <SelectSheet
        open={picking}
        onOpenChange={setPicking}
        title={P.location}
        searchable
        options={options}
        value={locationCode || null}
        onSelect={(code) => form.setPicked(Array.isArray(code) ? null : String(code))}
      />
      {canAct ? (
        // Backend phải re-check (fulfillment-picking:UPDATE, docs 07 §4.5); web waits for the map before sending
        <BottomActionBar
          primary={{
            label: P.action,
            loading: putBack.isPending,
            disabled: locations.isPending,
            onPress: submit,
          }}
        />
      ) : null}
    </>
  );
}

/** `fulfillment/put-backs/[lineId]` — put one picked carton back (web `PutBackDialog` → a screen: it scans). */
export function PutBackLineScreen({
  lineId,
  warehouseId,
}: {
  lineId: string;
  warehouseId: string | null;
}) {
  useHideTabBar();
  const can = usePermissionChecker();
  const actor = { can, userId: useAuthStore((state) => state.user?.userId ?? null) };
  // UI-only — Backend phải re-check (fulfillment-picking:READ / UPDATE, data scope)
  const canRead = canViewPutBacks(actor);
  const query = usePutBacks(warehouseId, canRead);
  const canGoBack = useCanGoBack();
  const row = query.data?.items.find((item) => item.lineId === lineId);
  const leave = () => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.putBacks));
  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader title={P.action} onBack={leave} />
      {!canRead ? (
        <Text className="px-[16px]" tone="secondary">
          {UI_LABELS.loadError.noReadTitle}
        </Text>
      ) : row ? (
        <Form row={row} canAct={canPutBack(actor)} onDone={leave} />
      ) : query.isError && !query.data ? (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : query.data ? (
        <PutBackLineGone />
      ) : (
        <DetailSkeleton />
      )}
    </KeyboardAvoidingView>
  );
}
