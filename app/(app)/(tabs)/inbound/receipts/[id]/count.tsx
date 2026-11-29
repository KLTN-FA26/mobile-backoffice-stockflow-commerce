import { useLocalSearchParams } from "expo-router";

import { ReceiptCountScreen } from "@/features/receipt/components/ReceiptCountScreen";

export default function ReceiptCountRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReceiptCountScreen id={id} />;
}
