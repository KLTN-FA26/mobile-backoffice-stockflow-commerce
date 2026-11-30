import { renderHook } from "@testing-library/react-native";

import { useListScreenQuery } from "./use-list-screen-query";

import type { ListScreenQuery } from "./use-list-screen-query";

const rowId = (row: Row) => row.id;

type Row = { id: string };

function query(overrides: Partial<ListScreenQuery<Row>> = {}): ListScreenQuery<Row> {
  return {
    status: "success",
    items: [],
    error: null,
    hasNextPage: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    isRefetching: false,
    isPlaceholderData: false,
    fetchNextPage: jest.fn(),
    refetch: jest.fn(),
    ...overrides,
  };
}

describe("useListScreenQuery", () => {
  it("keeps a row once when two pages both hold it (offsets shift between loads)", async () => {
    const { result } = await renderHook(() =>
      useListScreenQuery(
        query({ items: [{ id: "a" }, { id: "b" }, { id: "b" }, { id: "c" }] }),
        rowId,
      ),
    );
    expect(result.current.items.map(({ id }) => id)).toEqual(["a", "b", "c"]);
  });

  it("retries the next page when that is what failed, so the scroll position stays", async () => {
    const failed = query({ status: "error", isFetchNextPageError: true });
    const { result } = await renderHook(() => useListScreenQuery(failed, rowId));

    result.current.onRetry();

    expect(failed.fetchNextPage).toHaveBeenCalledTimes(1);
    expect(failed.refetch).not.toHaveBeenCalled();
  });

  it("reloads from the first page when the first load or a reload failed", async () => {
    const failed = query({ status: "error" });
    const { result } = await renderHook(() => useListScreenQuery(failed, rowId));

    result.current.onRetry();

    expect(failed.refetch).toHaveBeenCalledTimes(1);
  });
});
