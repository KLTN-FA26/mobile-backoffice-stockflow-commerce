import { useQuery } from "@tanstack/react-query";

import { LOAD_STATUS, SHARED_QUERY_ROOTS, SHIPPING_LIMITS } from "@/constants";

import { createInfiniteListQuery } from "@/lib/api/infinite-query";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createQueryKeys } from "@/lib/api/query-factory";

import { getLoad, listLoads } from "./api";

import type { ListLoadParams } from "./api";
import type { LoadRow } from "./types";

export const loadKeys = createQueryKeys<ListLoadParams>(SHARED_QUERY_ROOTS.fulfillmentLoads);
/** = web `shipmentKeys.all`: a scan or handover changes the shipments' status and load. */
export const SHIPMENT_ROOT_KEY = ["fulfillment-shipments"] as const;

/** Mobile: the loads list scrolls (N2). */
export const useLoads = createInfiniteListQuery<LoadRow, ListLoadParams>(loadKeys, listLoads);

/**
 * One load. While it is LOADING it reloads every 15 s (cartons scanned on another device show up, the handover button
 * opens once all are on) — mobile: only while the screen asks (`poll`: focused), not from a screen left in the stack.
 */
export function useLoad(loadId: string, options: { poll: boolean }) {
  return useQuery({
    queryKey: loadKeys.detail(loadId),
    queryFn: ({ signal }) => getLoad(loadId, signal),
    enabled: !!loadId,
    ...QUERY_TIMES.detail,
    refetchInterval: (query) =>
      options.poll && query.state.data?.status === LOAD_STATUS.LOADING
        ? SHIPPING_LIMITS.loadPollMs
        : false,
  });
}
