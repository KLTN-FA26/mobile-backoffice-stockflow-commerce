import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { Card, InfoRow, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import type { Load } from "../types";

const L = MOBILE_LABELS.loads;
const W = UI_LABELS.shipping.ftl.booking;

/**
 * The load at the top of the station (web `LoadInfoCard`, read only): code, status, plan vehicle (type, cargo box, payload — NC-1b), plate,
 * driver, waybill (the system's, made at the booking), booking note, how many lots and parcels. No carrier: the booking names none.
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
          value={load.vehiclePlate ?? W.notBooked}
          mono={!!load.vehiclePlate}
        />
        {load.driverName ? <InfoRow label={L.driver} value={load.driverName} /> : null}
        <InfoRow
          label={W.waybill}
          value={load.waybillNo ?? W.waybillPending}
          mono={!!load.waybillNo}
        />
        {load.bookingNote ? <InfoRow label={L.bookingNote} value={load.bookingNote} /> : null}
      </View>
    </Card>
  );
}
