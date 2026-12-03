import { useLocalSearchParams } from "expo-router";

import { PickingStationScreen } from "@/features/fulfillment/components/PickingStationScreen";

export default function PickingTaskRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PickingStationScreen id={id} />;
}
