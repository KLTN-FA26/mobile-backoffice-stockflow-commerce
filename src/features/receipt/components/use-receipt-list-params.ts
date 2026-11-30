import { RECEIPT_STATUSES } from "@/constants";

import { useListParams } from "@/hooks/use-list-params";

import type { ListGoodsReceiptParams } from "../api";
import type { ReceiptStatus } from "@/constants";

/** Same keys as the web list (`q`, `status`, `productionOrder`, `from`, `to`, `sort`), so links carry over. */
const DEFAULTS = {
  q: "",
  status: [] as string[],
  productionOrder: "",
  from: "",
  to: "",
  sort: "",
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function isReceiptStatus(value: string): value is ReceiptStatus {
  return (RECEIPT_STATUSES as readonly string[]).includes(value);
}

/** The list filters in the route params, and the BE query they make (web `useReceiptListState`). */
export function useReceiptListParams() {
  const list = useListParams(DEFAULTS);
  const { status, productionOrder, from, to, sort } = list.params;
  const query: ListGoodsReceiptParams = {
    search: list.debouncedQ || undefined,
    status: status.length > 0 ? status.filter(isReceiptStatus) : undefined,
    productionOrderId: productionOrder || undefined,
    receivedFrom: ISO_DAY.test(from) ? from : undefined,
    receivedTo: ISO_DAY.test(to) ? to : undefined,
    sort: sort || undefined,
  };
  return { ...list, query };
}

export type ReceiptListParams = ReturnType<typeof useReceiptListParams>;
