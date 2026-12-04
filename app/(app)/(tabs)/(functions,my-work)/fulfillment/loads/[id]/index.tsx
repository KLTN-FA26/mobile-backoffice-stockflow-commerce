import { useLocalSearchParams } from "expo-router";

import { LoadStationScreen } from "@/features/shipping/components/LoadStationScreen";

export default function LoadStationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LoadStationScreen id={id} />;
}
