import { useLocalSearchParams } from "expo-router";

import { TripBinScreen } from "@/features/putaway/components/TripBinScreen";

export default function PutawayTripBinRoute() {
  const { tripId, code } = useLocalSearchParams<{ tripId: string; code: string }>();
  return <TripBinScreen tripId={tripId} code={code} />;
}
