import { useLocalSearchParams } from "expo-router";

import { CycleCountStationScreen } from "@/features/inventory/components/CycleCountStationScreen";

export default function CycleCountStationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CycleCountStationScreen id={id} />;
}
