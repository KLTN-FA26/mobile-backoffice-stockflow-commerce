import { View } from "react-native";

import { UI_LABELS } from "@/constants";

import { Section, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import type { Load, LoadShipment } from "../types";

const L = UI_LABELS.shipping.load;

function ShipmentBlock({ shipment }: { shipment: LoadShipment }) {
  return (
    <View className="border-border-subtle gap-[6px] border-t pt-[10px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text weight="semibold" mono className="flex-1">
          {shipment.code}
        </Text>
        <StatusDot domain="shipment" status={shipment.status} />
      </View>
      <Text variant="meta" tone="secondary">
        {[
          shipment.orderNumber,
          `${shipment.loadedCount}/${shipment.packageCount} ${L.shipmentLoaded}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </Text>
      {shipment.packages.map((parcel) => (
        <View key={parcel.packageId} className="flex-row items-center justify-between gap-[8px]">
          <Text variant="meta" mono className="flex-1">
            {parcel.lpn || parcel.labelCode}
          </Text>
          <Text variant="meta" tone={parcel.loaded ? "positive" : "tertiary"}>
            {parcel.loaded ? UI_LABELS.shipping.scan.accepted : L.notLoaded}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** The lots on the truck and their parcels, read only (web `LoadShipments`; unscanning is done on the web). */
export function LoadShipmentList({ load }: { load: Load }) {
  return (
    <Section title={L.shipmentsTitle}>
      {load.shipments.length === 0 ? (
        <Text tone="secondary">{L.noShipments}</Text>
      ) : (
        load.shipments.map((shipment) => (
          <ShipmentBlock key={shipment.shipmentId} shipment={shipment} />
        ))
      )}
    </Section>
  );
}
