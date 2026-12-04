import { useLocalSearchParams } from "expo-router";

import { ReceiptDetailScreen } from "@/features/receipt/components/ReceiptDetailScreen";

export default function ReceiptDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReceiptDetailScreen id={id} />;
}
