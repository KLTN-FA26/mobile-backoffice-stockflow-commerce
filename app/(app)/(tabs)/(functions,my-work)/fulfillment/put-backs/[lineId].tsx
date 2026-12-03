import { useLocalSearchParams } from "expo-router";

import { PutBackLineRoute } from "@/features/fulfillment/components/PutBackLineRoute";

export default function PutBackRoute() {
  const { lineId } = useLocalSearchParams<{ lineId: string }>();
  return <PutBackLineRoute lineId={lineId} />;
}
