/**
 * Mobile only (owner MOB-TAB-0303, "Việc của tôi"): the cycle counts handed to the signed-in user.
 * BE `GET /inventory/cycle-counts` filters by `assignedUserId` (BE PR #578); web sends it for "Của tôi".
 * The ported `cycleCountListInput` is a verbatim copy that predates the field and would drop it, so this
 * request carries it itself. One status per call (BE `parse(status)`).
 */
import { CYCLE_COUNT_API, CYCLE_COUNT_QUERY_KEYS } from "@/constants/cycle-count";

import { createInfiniteListQuery } from "@/lib/api/infinite-query";
import { createQueryKeys } from "@/lib/api/query-factory";

import { cycleCountPageDto } from "./cycle-count-schemas";
import { inventoryRequest } from "./transport";

import type { CycleCountSummary } from "./cycle-count-types";
import type { CYCLE_COUNT_STATUSES } from "@/constants/cycle-count";

export type MyCycleCountParams = {
  status: (typeof CYCLE_COUNT_STATUSES)[number];
  warehouseId?: string;
  assignedUserId: string;
};

export function listMyCycleCounts(
  params: MyCycleCountParams & { page: number; size: number },
  signal?: AbortSignal,
) {
  return inventoryRequest(
    {
      url: CYCLE_COUNT_API.list,
      params: {
        page: params.page,
        size: params.size,
        status: params.status,
        ...(params.warehouseId ? { warehouseId: params.warehouseId } : {}),
        assignedUserId: params.assignedUserId,
      },
      signal,
    },
    cycleCountPageDto,
  );
}

// Under the cycle-count root, so a count, a submission or a cancel refreshes it with the other lists.
const myCycleCountKeys = createQueryKeys<MyCycleCountParams>(CYCLE_COUNT_QUERY_KEYS.all);
export const useMyCycleCounts = createInfiniteListQuery<CycleCountSummary, MyCycleCountParams>(
  { ...myCycleCountKeys, list: (params) => [...myCycleCountKeys.all, "mine", params] },
  listMyCycleCounts,
  5,
);
