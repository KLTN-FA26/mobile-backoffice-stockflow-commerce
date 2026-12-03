import { useLocalSearchParams } from "expo-router";

import { InventoryItemDetailScreen } from "@/features/inventory-item/components/InventoryItemDetailScreen";

export default function InventoryItemRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <InventoryItemDetailScreen id={id} />;
}
