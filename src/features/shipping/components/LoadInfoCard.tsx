import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { Card, InfoRow, ProgressBar, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import { reconcileLoad } from "../selectors";

import type { Load } from "../types";

const L = MOBILE_LABELS.loads;
const W = UI_LABELS.shipping.ftl.booking;

/** The load at the top of the station (web `LoadInfoCard`, read only): code, status, truck, waybill, progress. */
export function LoadInfoCard({ load }: { load: Load }) {
  const { loaded, expected } = reconcileLoad(load);
  return (
    <Card className="gap-[12px] p-[16px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text variant="title" weight="semibold" mono className="flex-1">
          {load.code}
        </Text>
        <StatusDot domain="shipment" status={load.status} />
      </View>
      <View className="gap-[6px]">
        <ProgressBar
          value={loaded}
          max={expected}
          accessibilityLabel={L.loadedOf(loaded, expected)}
        />
        <Text variant="meta" tone="secondary">
          {`${L.loadedOf(loaded, expected)} · ${L.shipments(load.shipmentCount)}`}
        </Text>
      </View>
      <View className="gap-[4px]">
        {load.loadPlanCode ? (
          <InfoRow
            label={L.plan}
            value={L.planLine(load.loadPlanCode, load.vehicleSeq ?? null)}
            mono
          />
        ) : null}
        <InfoRow label={L.carrier} value={load.carrierName ?? W.notBooked} />
        {load.vehiclePlate ? <InfoRow label={L.plate} value={load.vehiclePlate} mono /> : null}
        {load.driverName ? <InfoRow label={L.driver} value={load.driverName} /> : null}
        <InfoRow
          label={W.waybill}
          value={load.waybillNo ?? W.waybillPending}
          mono={!!load.waybillNo}
        />
      </View>
    </Card>
  );
}
