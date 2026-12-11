import { useLocalSearchParams } from "expo-router";

import { DriverIncidentScreen } from "@/features/driver-trip/components/DriverIncidentScreen";

/** `driver/[id]/incident` — a transport incident on the road (P5, docs 09 §4.3 step 9, BR-53). */
export default function DriverIncidentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DriverIncidentScreen loadId={id} />;
}
