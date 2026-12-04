import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";
import { useAuthStore } from "@/lib/auth";

import { CARD_ROWS } from "./types";

import type { CardData, CardState, WorkRow } from "./types";
import type { InfiniteListResult } from "@/lib/api/infinite-query";

export const NONE: CardData = { state: "loading", rows: [], total: 0, retry: () => undefined };

export type Source<T> = Pick<
  InfiniteListResult<T>,
  "items" | "totalElements" | "isPending" | "isError" | "refetch"
>;

/**
 * Several one-status queries read as one list (BE takes a single status per call). Rows keep the order of the
 * sources; a source that failed makes the card an error only when nothing could be shown from the others.
 */
export function merge<T>(
  sources: Source<T>[],
  toRow: (item: T) => WorkRow,
  ready: boolean,
): CardData {
  const retry = () => sources.forEach((source) => void source.refetch());
  if (!ready) return { ...NONE, retry };
  const rows = sources.flatMap((source) => source.items.slice(0, CARD_ROWS).map(toRow));
  // Still loading wins: the source that has not answered may bring rows. A failed source makes the card an
  // error only when it has nothing of its own and the others gave nothing to show either.
  const pending = sources.some((source) => source.isPending && !source.isError);
  const failed = sources.some((source) => source.isError && source.items.length === 0);
  const state: CardState = pending ? "loading" : failed && rows.length === 0 ? "error" : "ready";
  const total = sources.reduce((sum, source) => sum + (source.totalElements ?? 0), 0);
  return { state, rows, total, retry };
}

export function useScope() {
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const working = useWorkingWarehouse();
  return {
    userId,
    warehouseId: working.warehouseId ?? undefined,
    ready: userId !== null && working.settled,
  };
}
