import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { CARTON_PRINT_LABELS, MOBILE_LABELS } from "@/constants/mobile";

import { Section, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import type { Load, LoadParcel, LoadShipment } from "../types";

const L = UI_LABELS.shipping.load;

/** A carton whose label is to be printed again (on the web) is said on its row; nothing is "loaded" any more (BE-2: no scanning). */
const parcelState = (parcel: LoadParcel): string | null =>
  parcel.needsReprint ? CARTON_PRINT_LABELS.phase.needsReprint : null;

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
        {[shipment.orderNumber, MOBILE_LABELS.loads.parcels(shipment.packageCount)]
          .filter(Boolean)
          .join(" · ")}
      </Text>
      {shipment.packages.map((parcel) => (
        <View key={parcel.packageId} className="flex-row items-center justify-between gap-[8px]">
          <Text variant="meta" mono className="flex-1">
            {parcel.labelBarcode || parcel.lpn || parcel.labelCode}
          </Text>
          {parcelState(parcel) ? (
            <Text variant="meta" tone="warning">
              {parcelState(parcel)}
            </Text>
          ) : null}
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
