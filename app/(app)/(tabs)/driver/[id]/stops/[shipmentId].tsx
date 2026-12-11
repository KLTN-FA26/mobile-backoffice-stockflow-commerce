import { useLocalSearchParams } from "expo-router";

import { DeliveryRecordScreen } from "@/features/driver-trip/components/DeliveryRecordScreen";

/** `driver/[id]/stops/[shipmentId]` — record the delivery result of one stop, or see it once recorded (P5, docs 09 §4.3). */
export default function DriverStopRecordRoute() {
  const { id, shipmentId } = useLocalSearchParams<{ id: string; shipmentId: string }>();
  return <DeliveryRecordScreen loadId={id} shipmentId={shipmentId} />;
}
