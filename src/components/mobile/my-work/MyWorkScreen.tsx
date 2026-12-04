import { ClipboardCheck, ListChecks, PackageCheck, Truck, Warehouse } from "lucide-react-native";
import { ScrollView, View } from "react-native";

import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";
import { MY_WORK_LABELS } from "@/constants/mobile/my-work";
import {
  CYCLE_COUNT_PERMISSIONS,
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  PUTAWAY_TRIP_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
} from "@/constants/permissions";

import { usePermissionChecker } from "@/lib/auth";

import { LoadErrorState } from "@/components/shared/LoadErrorState";
import { Text } from "@/components/ui";

import { GlassBackground } from "../GlassPane";
import { HubHero } from "../HubHero";
import { useNavVisibility } from "../use-nav-visibility";

import { MyWorkCard, MyWorkPendingCard } from "./MyWorkCard";
import {
  useCycleCountCard,
  useLoadsCard,
  usePackingCard,
  usePickingCard,
  usePutawayCard,
} from "./use-card-data";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const C = MY_WORK_LABELS.cards;

function PickingCard() {
  return (
    <MyWorkCard
      title={C.picking.title}
      icon={Warehouse}
      empty={C.picking.empty}
      listHref={MOBILE_ROUTES.picking.list}
      data={usePickingCard()}
    />
  );
}

function PackingCard() {
  return (
    <MyWorkCard
      title={C.packing.title}
      icon={PackageCheck}
      empty={C.packing.empty}
      listHref={MOBILE_ROUTES.packing.list}
      data={usePackingCard()}
    />
  );
}

function PutawayCard() {
  return (
    <MyWorkCard
      title={C.putaway.title}
      icon={Truck}
      empty={C.putaway.empty}
      listHref={MOBILE_ROUTES.putaway.myTrip}
      data={usePutawayCard()}
    />
  );
}

function CycleCountCard() {
  return (
    <MyWorkCard
      title={C.cycleCount.title}
      icon={ClipboardCheck}
      empty={C.cycleCount.empty}
      listHref={MOBILE_ROUTES.inventory.cycleCounts}
      data={useCycleCountCard()}
    />
  );
}

function LoadsCard() {
  return (
    <MyWorkCard
      title={C.loads.title}
      icon={ListChecks}
      empty={C.loads.empty}
      listHref={MOBILE_ROUTES.loads.list}
      data={useLoadsCard()}
    />
  );
}

function Cards() {
  const { status, groups, retry, retrying } = useNavVisibility();
  const can = usePermissionChecker();
  const navKeys = new Set(groups.flatMap(({ items }) => items.map((item) => item.key)));
  // A card is there only for someone who may open its screen (nav item) and read its data.
  const shown = (navKey: string, read: PermissionCode) => navKeys.has(navKey) && can(read);
  const shows = {
    picking: shown("picking", FULFILLMENT_PICK_PERMISSIONS.read),
    packing: shown("packing", FULFILLMENT_PACKAGE_PERMISSIONS.read),
    putaway: shown("putaway-trip", PUTAWAY_TRIP_PERMISSIONS.read),
    cycleCount: shown("cycleCounts", CYCLE_COUNT_PERMISSIONS.read),
    loads: shown("loads", SHIPMENT_PERMISSIONS.read),
  };

  if (status === "error") {
    return <LoadErrorState kind="permissions" onRetry={retry} retrying={retrying} />;
  }
  if (status === "pending") return <MyWorkPendingCard />;
  if (!Object.values(shows).some(Boolean)) {
    return <Text tone="secondary">{MY_WORK_LABELS.noCards}</Text>;
  }
  return (
    <View className="gap-[16px]">
      {shows.picking ? <PickingCard /> : null}
      {shows.packing ? <PackingCard /> : null}
      {shows.putaway ? <PutawayCard /> : null}
      {shows.cycleCount ? <CycleCountCard /> : null}
      {shows.loads ? <LoadsCard /> : null}
    </View>
  );
}

/**
 * The Việc của tôi tab (owner MOB-TAB-0303): quick-open cards for the signed-in user's own work, each only for
 * someone with the permission for that area. UI-only gating — Backend phải re-check every request.
 */
export function MyWorkScreen() {
  return (
    <GlassBackground>
      <ScrollView className="flex-1" contentContainerClassName="pb-[24px]">
        <HubHero title={MOBILE_LABELS.tabs.myWork} />
        <View className="mx-[16px] -mt-[16px] gap-[16px]">
          <Cards />
        </View>
      </ScrollView>
    </GlassBackground>
  );
}
