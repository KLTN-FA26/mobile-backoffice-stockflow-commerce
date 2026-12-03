/**
 * The data of each card (owner MOB-TAB-0303): the existing list hooks, narrowed to the signed-in user and the
 * working warehouse. The list hooks are the stand-ins; their params are what the BE gets.
 */
import { renderHook } from "@testing-library/react-native";

import { MOBILE_ROUTES } from "@/constants/mobile";

import { useCartonCheckQueueList, useFulfillmentTaskList } from "@/features/fulfillment";
import { useMyCycleCounts } from "@/features/inventory";
import { useCurrentTrip } from "@/features/putaway";
import { useLoads } from "@/features/shipping/queries";

import {
  useCycleCountCard,
  useLoadsCard,
  usePackingCard,
  usePickingCard,
  usePutawayCard,
} from "./use-card-data";

import type { Source } from "./card-merge";

let mockScope = {
  userId: "u-me" as string | null,
  warehouseId: "w-1" as string | undefined,
  ready: true,
};
jest.mock("./card-merge", () => ({
  ...jest.requireActual<typeof import("./card-merge")>("./card-merge"),
  useScope: () => mockScope,
}));
jest.mock("@/features/fulfillment", () => ({
  useCartonCheckQueueList: jest.fn(),
  useFulfillmentTaskList: jest.fn(),
}));
jest.mock("@/features/inventory", () => ({ useMyCycleCounts: jest.fn() }));
jest.mock("@/features/putaway", () => ({
  tripProgress: (trip: { cartons: { placed: boolean }[] }) => ({
    placed: trip.cartons.filter((carton) => carton.placed).length,
    total: trip.cartons.length,
  }),
  useCurrentTrip: jest.fn(),
}));
jest.mock("@/features/shipping/queries", () => ({ useLoads: jest.fn() }));

const taskList = jest.mocked(useFulfillmentTaskList);
const queueList = jest.mocked(useCartonCheckQueueList);
const countList = jest.mocked(useMyCycleCounts);
const loadList = jest.mocked(useLoads);
const currentTrip = jest.mocked(useCurrentTrip);

function page<T>(items: T[], patch: Partial<Source<T>> = {}) {
  return {
    items,
    totalElements: items.length,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
    ...patch,
  };
}

/** The list hooks answer by the status they were asked for. */
function byStatus<T>(rows: Record<string, T[]>) {
  return (params: { status?: string }) => page(rows[params.status ?? ""] ?? []);
}

// The hooks' real return types are far wider than what a card reads; the cast is the test seam.
function answer<T>(mock: jest.Mock, impl: (params: T) => unknown) {
  mock.mockImplementation(impl);
}

beforeEach(() => {
  jest.resetAllMocks();
  mockScope = { userId: "u-me", warehouseId: "w-1", ready: true };
});

describe("usePickingCard", () => {
  it("asks for my tasks in my warehouse that are not picked yet, Picking before Pending", async () => {
    answer(
      taskList,
      byStatus({
        PICKING: [
          { taskId: "t-1", orderNumber: "SO-1", taskNumber: "TK-1", pickStatus: "Picking" },
        ],
        PENDING: [{ taskId: "t-2", orderNumber: null, taskNumber: "TK-2", pickStatus: "Pending" }],
      }),
    );
    const { result } = await renderHook(() => usePickingCard());

    const calls = taskList.mock.calls.map(([params]) => params);
    expect(calls).toEqual([
      { warehouseId: "w-1", assignedUserId: "u-me", status: "PICKING" },
      { warehouseId: "w-1", assignedUserId: "u-me", status: "PENDING" },
    ]);
    expect(result.current.rows.map(({ key, title, href }) => ({ key, title, href }))).toEqual([
      { key: "t-1", title: "SO-1", href: MOBILE_ROUTES.picking.task("t-1") },
      { key: "t-2", title: "TK-2", href: MOBILE_ROUTES.picking.task("t-2") },
    ]);
    expect(result.current.total).toBe(2);
  });

  it("does not run a query until the user and the warehouse are known", async () => {
    mockScope = { userId: null, warehouseId: undefined, ready: false };
    answer(taskList, () => page([], { isPending: true }));
    const { result } = await renderHook(() => usePickingCard());
    expect(taskList.mock.calls.every(([, options]) => options?.enabled === false)).toBe(true);
    expect(result.current.state).toBe("loading");
  });
});

describe("usePackingCard", () => {
  const row = (patch: Record<string, unknown>) => ({
    taskId: "p-1",
    orderNumber: "SO-9",
    taskNumber: "TK-9",
    status: "IN_PROGRESS",
    startedBy: "u-me",
    cartonCount: 0,
    checkedCount: 0,
    labeledCount: 0,
    ...patch,
  });

  it("lists the sessions I am checking, then the waiting queue of my warehouse", async () => {
    answer(
      queueList,
      byStatus({
        IN_PROGRESS: [row({ taskId: "mine" }), row({ taskId: "theirs", startedBy: "u-other" })],
        PENDING: [row({ taskId: "waiting", status: "PENDING", startedBy: null })],
      }),
    );
    const { result } = await renderHook(() => usePackingCard());

    expect(queueList.mock.calls.map(([params]) => params)).toEqual([
      { warehouseId: "w-1", status: "IN_PROGRESS" },
      { warehouseId: "w-1", status: "PENDING" },
    ]);
    // Someone else's open session is not my work.
    expect(result.current.rows.map((r) => r.key)).toEqual(["mine", "waiting"]);
    expect(result.current.rows.map((r) => r.href)).toEqual([
      MOBILE_ROUTES.packing.task("mine"),
      MOBILE_ROUTES.packing.task("waiting"),
    ]);
    expect(result.current.rows[0]?.subtitle).toContain("Bạn đang kiểm");
    expect(result.current.rows[1]?.subtitle).toContain("Chờ kiểm");
    expect(result.current.total).toBe(2);
  });
});

describe("usePutawayCard", () => {
  it("shows my open trip with its progress, one row into the trip screen", async () => {
    currentTrip.mockReturnValue({
      isPending: false,
      isError: false,
      refetch: jest.fn(),
      data: { id: "trip-1", cartons: [{ placed: true }, { placed: false }, { placed: false }] },
    } as never);
    const { result } = await renderHook(() => usePutawayCard());
    expect(result.current).toMatchObject({ state: "ready", total: 1 });
    expect(result.current.rows).toHaveLength(1);
    expect(result.current.rows[0]).toMatchObject({
      key: "trip-1",
      subtitle: "1/3 thùng đã cất",
      href: MOBILE_ROUTES.putaway.myTrip,
    });
  });

  it("is empty when I have not opened a trip", async () => {
    currentTrip.mockReturnValue({
      isPending: false,
      isError: false,
      refetch: jest.fn(),
      data: null,
    } as never);
    const { result } = await renderHook(() => usePutawayCard());
    expect(result.current).toMatchObject({ state: "ready", rows: [], total: 0 });
  });

  it("is loading, then a quiet error, and retry reads the trip again", async () => {
    const refetch = jest.fn();
    currentTrip.mockReturnValue({ isPending: true, isError: false, refetch } as never);
    expect((await renderHook(() => usePutawayCard())).result.current.state).toBe("loading");

    currentTrip.mockReturnValue({ isPending: false, isError: true, refetch } as never);
    const { result } = await renderHook(() => usePutawayCard());
    expect(result.current.state).toBe("error");
    result.current.retry();
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe("useCycleCountCard", () => {
  it("asks BE for the counts assigned to me that are not finished, In progress before Planned", async () => {
    answer(
      countList,
      byStatus({
        IN_PROGRESS: [
          {
            id: "c-1",
            countNumber: "CC-1",
            warehouseName: "Kho A",
            countedCount: 2,
            lineCount: 5,
            status: "IN_PROGRESS",
          },
        ],
        PLANNED: [
          {
            id: "c-2",
            countNumber: "CC-2",
            warehouseCode: "WH2",
            countedCount: 0,
            lineCount: 4,
            status: "PLANNED",
          },
        ],
      }),
    );
    const { result } = await renderHook(() => useCycleCountCard());

    expect(countList.mock.calls.map(([params]) => params)).toEqual([
      { warehouseId: "w-1", assignedUserId: "u-me", status: "IN_PROGRESS" },
      { warehouseId: "w-1", assignedUserId: "u-me", status: "PLANNED" },
    ]);
    expect(
      result.current.rows.map(({ title, subtitle, href }) => ({ title, subtitle, href })),
    ).toEqual([
      { title: "CC-1", subtitle: "Kho A 2/5", href: MOBILE_ROUTES.inventory.cycleCount("c-1") },
      { title: "CC-2", subtitle: "WH2 0/4", href: MOBILE_ROUTES.inventory.cycleCount("c-2") },
    ]);
  });
});

describe("useLoadsCard", () => {
  it("lists the loads of my warehouse being loaded, then those with a vehicle booked", async () => {
    answer(
      loadList,
      byStatus({
        LOADING: [
          {
            loadId: "l-1",
            code: "LD-1",
            carrierName: "GHN",
            vehiclePlate: "51C-123.45",
            status: "LOADING",
          },
        ],
        VEHICLE_BOOKED: [
          {
            loadId: "l-2",
            code: "LD-2",
            carrierName: null,
            vehiclePlate: null,
            status: "VEHICLE_BOOKED",
          },
        ],
      }),
    );
    const { result } = await renderHook(() => useLoadsCard());

    expect(loadList.mock.calls.map(([params]) => params)).toEqual([
      { warehouseId: "w-1", status: "LOADING" },
      { warehouseId: "w-1", status: "VEHICLE_BOOKED" },
    ]);
    expect(
      result.current.rows.map(({ title, subtitle, href }) => ({ title, subtitle, href })),
    ).toEqual([
      { title: "LD-1", subtitle: "GHN · 51C-123.45", href: MOBILE_ROUTES.loads.detail("l-1") },
      { title: "LD-2", subtitle: undefined, href: MOBILE_ROUTES.loads.detail("l-2") },
    ]);
  });
});
