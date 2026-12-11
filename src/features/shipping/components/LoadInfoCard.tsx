import { View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { Card, InfoRow, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import type { Load } from "../types";

const L = MOBILE_LABELS.loads;

/**
 * The load at the top of its screen (web `LoadInfoCard`, read only): code, status, plan vehicle (type, cargo box, payload — NC-1b), plate,
 * driver, how many lots and parcels. P4 (11/12/2026): no booking parts any more (waybill, booking note) — vehicles are assigned on the web.
 */
export function LoadInfoCard({ load }: { load: Load }) {
  return (
    <Card className="gap-[12px] p-[16px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text variant="title" weight="semibold" mono className="flex-1">
          {load.code}
        </Text>
        <StatusDot domain="shipment" status={load.status} />
      </View>
      <Text variant="meta" tone="secondary">
        {`${L.parcels(load.expectedPackageCount)} · ${L.shipments(load.shipmentCount)}`}
      </Text>
      <View className="gap-[4px]">
        {load.loadPlanCode ? (
          <InfoRow
            label={L.plan}
            value={L.planLine(load.loadPlanCode, load.vehicleSeq ?? null)}
            mono
          />
        ) : null}
        {load.vehicle?.typeName ? (
          <InfoRow label={L.vehicleType} value={load.vehicle.typeName} />
        ) : null}
        {load.vehicle ? (
          <InfoRow
            label={L.cargoBox}
            value={L.cargoBoxValue(
              load.vehicle.boxLengthMm,
              load.vehicle.boxWidthMm,
              load.vehicle.boxHeightMm,
            )}
          />
        ) : null}
        {load.vehicle?.maxPayloadKg != null ? (
          <InfoRow label={L.payload} value={L.payloadValue(load.vehicle.maxPayloadKg)} />
        ) : null}
        <InfoRow
          label={L.plate}
          value={load.vehiclePlate ?? L.notAssigned}
          mono={!!load.vehiclePlate}
        />
        {load.driverName ? <InfoRow label={L.driver} value={load.driverName} /> : null}
      </View>
    </Card>
  );
}
