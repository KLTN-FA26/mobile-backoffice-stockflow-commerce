import { useLocalSearchParams } from "expo-router";

import { ItemLogisticsScreen } from "@/features/inventory-item/components/ItemLogisticsScreen";

export default function ItemLogisticsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ItemLogisticsScreen id={id} />;
}
