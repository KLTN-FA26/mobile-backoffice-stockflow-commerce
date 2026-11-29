import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { apiReceipt, apiReceiptPage } from "../__fixtures__/receipt";
import { useConfirmGoodsReceipt } from "../mutations";
import { receiptKeys, useGoodsReceipts } from "../queries";

import type { ReactNode } from "react";

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, wrapper };
}

afterEach(() => jest.restoreAllMocks());

describe("receipt hooks", () => {
  it("the list scrolls page by page: the next page asks the BE for page 1", async () => {
    const get = jest
      .spyOn(api, "get")
      .mockResolvedValueOnce({
        data: { ...apiReceiptPage([apiReceipt({ id: "r1" })]), hasNext: true, totalElements: 2 },
      })
      .mockResolvedValueOnce({ data: apiReceiptPage([apiReceipt({ id: "r2" })]) });
    const { wrapper } = setup();

    const { result } = await renderHook(() => useGoodsReceipts({}), { wrapper });
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.items.map(({ id }) => id)).toEqual(["r1", "r2"]));
    expect(get.mock.calls[1]?.[1]?.params).toMatchObject({ page: 1 });
  });

  it("confirming a receipt someone else changed reloads it before the screen hears of the error", async () => {
    jest
      .spyOn(api, "post")
      .mockRejectedValueOnce(new ApiError(409, "INVALID_RECEIPT_TRANSITION", "stale"));
    const { queryClient, wrapper } = setup();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const onError = jest.fn();

    const { result } = await renderHook(() => useConfirmGoodsReceipt({ onError }), { wrapper });
    await act(async () => {
      result.current.mutate("r1");
    });

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: receiptKeys.all });
  });
});
