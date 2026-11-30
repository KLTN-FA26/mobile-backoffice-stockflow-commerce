import { createInfiniteListQuery } from "@/lib/api/infinite-query";
import { createDetailQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getGoodsReceipt, listGoodsReceipts } from "./api";

import type { ListGoodsReceiptParams } from "./api";
import type { GoodsReceipt } from "./types";

export const receiptKeys = createQueryKeys<ListGoodsReceiptParams>("goods-receipts");

/** Mobile: the list scrolls and loads the next page while the BE says `hasNext` (web pages by number). */
export const useGoodsReceipts = createInfiniteListQuery(receiptKeys, listGoodsReceipts);

export const useGoodsReceipt = createDetailQuery<GoodsReceipt>(receiptKeys, getGoodsReceipt);
