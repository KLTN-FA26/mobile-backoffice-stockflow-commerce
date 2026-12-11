import { useLocalSearchParams } from "expo-router";

import { DriverTripDetailScreen } from "@/features/driver-trip/components/DriverTripDetailScreen";

/** `driver/[id]` — one of my trips and its journey milestones (docs 09 §4.5). */
export default function DriverTripRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DriverTripDetailScreen id={id} />;
}
