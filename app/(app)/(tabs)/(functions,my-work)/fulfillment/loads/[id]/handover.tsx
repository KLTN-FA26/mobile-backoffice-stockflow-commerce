import { useLocalSearchParams } from "expo-router";

import { LoadHandoverScreen } from "@/features/shipping/components/LoadHandoverScreen";

export default function LoadHandoverRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LoadHandoverScreen id={id} />;
}
