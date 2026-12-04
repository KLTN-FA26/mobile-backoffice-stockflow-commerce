import { router, useCanGoBack, useIsFocused } from "expo-router";

import { LOAD_STATUS, SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { KeyboardScreen } from "@/components/mobile/KeyboardScreen";
import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { hasPendingUnloads } from "../ftl-selectors";
import { allowedLoadActions } from "../lifecycle";
import { loadNoActionReason } from "../load-no-action-reason";
import { useLoad } from "../queries";

import { LoadActionBar } from "./LoadActionBar";
import { LoadInfoCard } from "./LoadInfoCard";
import { LoadPackCard } from "./LoadPackCard";
import { LoadScanCard } from "./LoadScanCard";
import { LoadShipmentList } from "./LoadShipmentList";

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

/**
 * What stands for the old scan area (web `LoadScanSection`): unloading on the web, else "Thử quét" while the goods are still at the
 * warehouse (booked, or an old loading load), else why nothing can be done. Nothing here writes. Backend phải re-check
 * (`fulfillment-shipments:READ`).
 */
function ScanArea({ load }: { load: Load }) {
  const unloadable = [LOADING, CANCELLED, PLANNED].some((status) => status === load.status);
  if (unloadable && hasPendingUnloads(load)) return <Note text={L.unloadOnWeb} />;
  if (load.status === VEHICLE_BOOKED || load.status === LOADING)
    return <LoadScanCard load={load} />;
  if (load.status === PLANNED) return null;
  return <Note text={loadNoActionReason(load)} />;
}

/**
 * `fulfillment/loads/[id]` — the vehicle (docs 09 §4.1; web load page; BE-2 04/12/2026): the truck, the pack of documents as the web
 * printed it, "Thử quét" (reads, writes nothing), the lots read only, and "Xác nhận bàn giao" from "Đã đặt xe". No "Bắt đầu xếp
 * xe", no scanning parcels on; booking, waybills, printing, "Gỡ lô khỏi xe" and cancelling stay on the web (text only, MOB-LINK).
 * Reloads every 15 s while loading (an old load) and on screen.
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
      <StationScroll
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-[12px] px-[16px] pt-[8px]"
      >
        <LoadInfoCard load={load} />
        {load.status === VEHICLE_BOOKED || load.status === LOADING ? (
          <LoadPackCard load={load} />
        ) : null}
        <ScanArea load={load} />
        <LoadShipmentList load={load} />
        <Text variant="meta" tone="tertiary">
          {L.onWeb}
        </Text>
      </StationScroll>
    );
  };

  return (
    <KeyboardScreen>
      <ScreenHeader
        title={UI_LABELS.shipping.load.title}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.loads.list))}
      />
      {body()}
      {load ? <LoadActionBar load={load} actions={actions} /> : null}
    </KeyboardScreen>
  );
}
