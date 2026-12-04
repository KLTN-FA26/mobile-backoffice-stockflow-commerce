import { renderHook } from "@testing-library/react-native";

import { useAuthStore } from "@/lib/auth";

import { merge, NONE, useScope } from "./card-merge";
import { CARD_ROWS } from "./types";

import type { Source } from "./card-merge";
import type { WorkRow } from "./types";

let mockWorking: { warehouseId: string | null; settled: boolean } = {
  warehouseId: "w-1",
  settled: true,
};
jest.mock("@/hooks/use-working-warehouse", () => ({
  useWorkingWarehouse: () => mockWorking,
}));

type Item = { id: string };

const toRow = (item: Item): WorkRow => ({ key: item.id, title: item.id, href: `/x/${item.id}` });

function source(
  ids: string[],
  patch: Partial<Source<Item>> & { total?: number } = {},
): Source<Item> {
  const { total, ...rest } = patch;
  return {
    items: ids.map((id) => ({ id })),
    totalElements: total ?? ids.length,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
    ...rest,
  } as Source<Item>;
}

const failed = () => source([], { isError: true, totalElements: null });
const loading = () => source([], { isPending: true, totalElements: null });

describe("merge", () => {
  it("is loading, with no rows, until the working warehouse and the user are known", () => {
    const result = merge([source(["a"])], toRow, false);
    expect(result).toMatchObject({ state: "loading", rows: [], total: 0 });
  });

  it("reads several one-status queries as one list, in the order of the sources", () => {
    const result = merge([source(["a", "b"], { total: 5 }), source(["c"])], toRow, true);
    expect(result.state).toBe("ready");
    expect(result.rows.map((row) => row.key)).toEqual(["a", "b", "c"]);
    // The total is the sum of what each source reports, not the rows it loaded.
    expect(result.total).toBe(6);
  });

  it("takes at most CARD_ROWS rows from one source", () => {
    const many = Array.from({ length: CARD_ROWS + 4 }, (_, i) => `r${i}`);
    expect(merge([source(many)], toRow, true).rows).toHaveLength(CARD_ROWS);
  });

  it("is ready and empty when every source is empty", () => {
    expect(merge([source([]), source([])], toRow, true)).toMatchObject({
      state: "ready",
      rows: [],
      total: 0,
    });
  });

  it("is loading while any source is still on its first load", () => {
    expect(merge([source(["a"]), loading()], toRow, true).state).toBe("loading");
  });

  it("is an error when a source failed and nothing could be shown from the others", () => {
    expect(merge([failed(), source([])], toRow, true).state).toBe("error");
  });

  it("keeps the rows of the sources that loaded when another failed", () => {
    const result = merge([failed(), source(["b"])], toRow, true);
    expect(result.state).toBe("ready");
    expect(result.rows.map((row) => row.key)).toEqual(["b"]);
  });

  it("retry asks every source again", () => {
    const first = source(["a"]);
    const second = failed();
    merge([first, second], toRow, true).retry();
    expect(first.refetch).toHaveBeenCalledTimes(1);
    expect(second.refetch).toHaveBeenCalledTimes(1);
  });

  it("NONE is the loading card", () => {
    expect(NONE).toMatchObject({ state: "loading", rows: [], total: 0 });
  });
});

describe("useScope", () => {
  beforeEach(() => {
    mockWorking = { warehouseId: "w-1", settled: true };
    useAuthStore.setState({ user: null });
  });

  it("is not ready without a signed-in user", async () => {
    const { result } = await renderHook(() => useScope());
    expect(result.current).toMatchObject({ userId: null, warehouseId: "w-1", ready: false });
  });

  it("is not ready until the working warehouse is settled", async () => {
    useAuthStore.getState().login(
      {
        userId: "u-1",
        username: "u",
        email: "u@stockflow.vn",
        fullName: "U",
        status: "ACTIVE",
        roles: [],
        lastLoginAt: null,
        mustChangePassword: false,
      },
      Date.now() + 3_600_000,
    );
    mockWorking = { warehouseId: null, settled: false };
    const { result } = await renderHook(() => useScope());
    expect(result.current).toMatchObject({ userId: "u-1", warehouseId: undefined, ready: false });
  });

  it("is ready with the user and the settled warehouse", async () => {
    useAuthStore.getState().login(
      {
        userId: "u-1",
        username: "u",
        email: "u@stockflow.vn",
        fullName: "U",
        status: "ACTIVE",
        roles: [],
        lastLoginAt: null,
        mustChangePassword: false,
      },
      Date.now() + 3_600_000,
    );
    const { result } = await renderHook(() => useScope());
    expect(result.current).toMatchObject({ userId: "u-1", warehouseId: "w-1", ready: true });
  });
});
