import { useLocalSearchParams } from "expo-router";

import { CartonCheckStationScreen } from "@/features/fulfillment/components/CartonCheckStationScreen";

export default function CartonCheckRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CartonCheckStationScreen id={id} />;
}
