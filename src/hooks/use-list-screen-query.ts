/**
 * An infinite list query as `ListScreen` props (list-screen.md, "first list screen"): the rows
 * without the duplicates that shifting offsets put on two pages, and a retry that asks again for
 * what failed — the next page when it was the next page, so the scroll position stays.
 * (`ListScreen` itself replays an end reached that a reload swallowed.)
 */
import { useMemo } from "react";

export type ListScreenQuery<TItem> = {
  status: "pending" | "error" | "success";
  items: TItem[];
  error: unknown;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  isRefetching: boolean;
  isPlaceholderData: boolean;
  fetchNextPage: () => unknown;
  refetch: () => unknown;
};

export function useListScreenQuery<TItem>(
  query: ListScreenQuery<TItem>,
  getId: (item: TItem) => string,
) {
  const { items: pages } = query;
  // Keeps the first time each id shows up. `getId` is the list's `keyExtractor`: pass a module-level
  // function, as an inline one would rebuild the rows every render (FlashList re-processes them).
  const items = useMemo(() => {
    const seen = new Set<string>();
    return pages.filter((item) => {
      const id = getId(item);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }, [pages, getId]);

  return {
    status: query.status,
    items,
    error: query.error,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    isRefetching: query.isRefetching,
    isPlaceholderData: query.isPlaceholderData,
    onEndReached: () => void query.fetchNextPage(),
    onRefresh: () => void query.refetch(),
    onRetry: () => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch()),
  };
}
