import { useLocalSearchParams } from "expo-router";

import { ReturnStationScreen } from "@/features/return/components/ReturnStationScreen";

export default function ReturnStationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReturnStationScreen id={id} />;
}
