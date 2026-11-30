import { useLocalSearchParams } from "expo-router";

import { PutawayTripScreen } from "@/features/putaway/components/PutawayTripScreen";

export default function PutawayTripRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  return <PutawayTripScreen tripId={tripId} />;
}
