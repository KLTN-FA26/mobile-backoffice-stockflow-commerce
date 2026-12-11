import { router, useCanGoBack, useIsFocused } from "expo-router";
import { View } from "react-native";

import { SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useCan } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { useLoad } from "../queries";

import { LoadInfoCard } from "./LoadInfoCard";
import { LoadShipmentList } from "./LoadShipmentList";

const L = MOBILE_LABELS.loads;

function Note({ text }: { text: string }) {
  return (
    <Card className="p-[16px]">
      <Text tone="secondary">{text}</Text>
    </Card>
  );
}

/**
 * `fulfillment/loads/[id]` — one vehicle of the working warehouse, READ ONLY (docs 09 §4.1): the truck and its lots. Owner decision
 * (P4, 11/12/2026, impl-giao-p2-mobile-cu): assigning the vehicle and driver, printing the pack, "Thử quét" and confirming the
 * handover are done on the web; the driver records the journey in "Chuyến của tôi". Backend phải re-check (`fulfillment-shipments:READ`).
 */
export function LoadStationScreen({ id }: { id: string }) {
  // Backend phải re-check (DispatchController: fulfillment-shipments:READ)
  const canRead = useCan(SHIPMENT_PERMISSIONS.read);
  const canGoBack = useCanGoBack();
  const query = useLoad(canRead ? id : "", { poll: useIsFocused() });
  const load = query.data;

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
      <StationScroll contentContainerClassName="gap-[12px] px-[16px] pt-[8px]">
        <LoadInfoCard load={load} />
        <LoadShipmentList load={load} />
        <Text variant="meta" tone="tertiary">
          {L.onWeb}
        </Text>
      </StationScroll>
    );
  };

  return (
    <View className="flex-1">
      <ScreenHeader
        title={UI_LABELS.shipping.load.title}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.loads.list))}
      />
      {body()}
    </View>
  );
}
