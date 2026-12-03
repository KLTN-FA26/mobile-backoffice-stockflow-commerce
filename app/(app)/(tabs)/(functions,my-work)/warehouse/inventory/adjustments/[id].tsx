import { useLocalSearchParams } from "expo-router";

import { AdjustmentDetailScreen } from "@/features/inventory/components/AdjustmentDetailScreen";

export default function AdjustmentDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdjustmentDetailScreen id={id} />;
}
