import { router, useCanGoBack, useIsFocused } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";

import { LOAD_STATUS, SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { hasPendingUnloads } from "../ftl-selectors";
import { allowedLoadActions, hasLoadAction } from "../lifecycle";
import { loadNoActionReason } from "../load-no-action-reason";
import { useLoad } from "../queries";
import { loadedLabelCodes } from "../selectors";

import { LoadActionBar } from "./LoadActionBar";
import { LoadInfoCard } from "./LoadInfoCard";
import { LoadScanCard } from "./LoadScanCard";
import { LoadShipmentList } from "./LoadShipmentList";
import { RejectedScans, useRejectedScans, withoutLoaded } from "./RejectedScans";

import type { AllowedLoadAction } from "../lifecycle";
import type { Load } from "../types";

const L = MOBILE_LABELS.loads;
const { LOADING, CANCELLED, PLANNED, VEHICLE_BOOKED } = LOAD_STATUS;

function Note({ text }: { text: string }) {
  return (
    <Card className="p-[16px]">
      <Text tone="secondary">{text}</Text>
    </Card>
  );
}

/** What replaces the scan field (web `LoadScanSection`): unloading first, else the field, else why there is none. */
function ScanArea({ load, actions }: { load: Load; actions: readonly AllowedLoadAction[] }) {
  const rejected = useRejectedScans(load.loadId);
  const items = withoutLoaded(rejected.items, loadedLabelCodes(load));
  const unloadable = [LOADING, CANCELLED, PLANNED].some((status) => status === load.status);
  if (unloadable && hasPendingUnloads(load)) {
    return (
      <>
        <Note text={L.unloadOnWeb} />
        <RejectedScans items={items} onClear={rejected.clear} />
      </>
    );
  }
  if (hasLoadAction(actions, "scan")) return <LoadScanCard load={load} />;
  if (load.status === PLANNED || load.status === VEHICLE_BOOKED) return null;
  return (
    <>
      <Note text={loadNoActionReason(load)} />
      {load.status === LOADING ? <RejectedScans items={items} onClear={rejected.clear} /> : null}
    </>
  );
}

/**
 * `fulfillment/loads/[id]` — the loading station (docs 09 §4.1; web load page): the truck and its progress, start
 * loading, scan parcels on, the lots read only; booking, waybills, unscanning and cancelling stay on the web.
 * Reloads every 15 s while loading and on screen (another device scans the same truck).
 */
export function LoadStationScreen({ id }: { id: string }) {
  useHideTabBar();
  const can = usePermissionChecker();
  const canGoBack = useCanGoBack();
  // Backend phải re-check (DispatchController: fulfillment-shipments:READ)
  const canRead = can(SHIPMENT_PERMISSIONS.read);
  const query = useLoad(canRead ? id : "", { poll: useIsFocused() });
  const load = query.data;
  const actions = load ? allowedLoadActions(load, { can }) : [];

  const body = () => {
    if (!canRead) return <Note text={L.noRead} />;
    if (query.isError && load === undefined)
      return (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      );
    if (load === undefined) return <DetailSkeleton />;
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-[12px] px-[16px] pb-[24px] pt-[8px]"
      >
        <LoadInfoCard load={load} />
        <ScanArea load={load} actions={actions} />
        <LoadShipmentList load={load} />
        <Text variant="meta" tone="tertiary">
          {L.onWeb}
        </Text>
      </ScrollView>
    );
  };

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={UI_LABELS.shipping.load.title}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.loads.list))}
      />
      {body()}
      {load ? <LoadActionBar load={load} actions={actions} /> : null}
    </KeyboardAvoidingView>
  );
}
