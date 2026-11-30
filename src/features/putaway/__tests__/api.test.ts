import MockAdapter from "axios-mock-adapter";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { confirmPutaway, getPutawayTask, listPutawayTasks } from "../api";
import {
  closeTrip,
  departTrip,
  forceCloseTrip,
  getCurrentTrip,
  getTrip,
  loadTripCarton,
  openTrip,
  placeTripCarton,
  reassignTripCarton,
  unloadTripCarton,
} from "../trip-api";

import { task } from "./fixtures";
import { trip } from "./trip-fixtures";

// Mobile api contract (axios-mock-adapter): web's mock-contract suites run on its mock BE, which mobile has not got (D5).
const http = new MockAdapter(api);
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 200,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

beforeEach(() => http.reset());

describe("putaway task api", () => {
  // docs 05 §4.2: BE needs a warehouse or a receipt; the receipt wins when both are given
  it("lists one page of 200 by warehouse, or by receipt first", async () => {
    http.onGet("/putaway-tasks").reply(200, page([task()]));
    await listPutawayTasks({ warehouseId: "wh-1" });
    await listPutawayTasks({ warehouseId: "wh-1", receiptId: "gr-1" });
    expect(http.history.get[0]?.params).toEqual({ page: 0, size: 200, warehouseId: "wh-1" });
    expect(http.history.get[1]?.params).toEqual({ page: 0, size: 200, receiptId: "gr-1" });
  });

  it("reads one task with its suggestions", async () => {
    http.onGet("/putaway-tasks/t%2F1").reply(200, task({ id: "t/1" }));
    expect((await getPutawayTask("t/1")).id).toBe("t/1");
  });

  // docs 05 §4.4: whole carton into the scanned bin, with an Idempotency-Key
  it("confirms with LPN, bin and the idempotency key", async () => {
    http.onPost("/putaway-tasks/t-1/confirmations").reply(200, task({ status: "DONE" }));
    await confirmPutaway({
      taskId: "t-1",
      values: { lpn: "LPN-1", locationCode: "A-01" },
      idempotencyKey: "k-1",
    });
    const sent = http.history.post[0];
    expect(JSON.parse(String(sent?.data))).toEqual({ lpn: "LPN-1", locationCode: "A-01" });
    expect(sent?.headers?.["Idempotency-Key"]).toBe("k-1");
  });

  it("turns a BE refusal into an ApiError", async () => {
    http.onPost("/putaway-tasks/t-1/confirmations").reply(409, {
      success: false,
      errorCode: "PUTAWAY_LPN_MISMATCH",
      message: "x",
    });
    await expect(
      confirmPutaway({
        taskId: "t-1",
        values: { lpn: "X", locationCode: "A" },
        idempotencyKey: "k",
      }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("putaway trip api", () => {
  it("reads no current trip as null", async () => {
    http.onGet("/putaway-trips/current").reply(200, null);
    expect(await getCurrentTrip()).toBeNull();
  });

  it("opens a trip at a warehouse and loads a carton, with keys", async () => {
    http.onPost("/putaway-trips").reply(200, trip());
    http.onPost("/putaway-trips/trip-1/cartons").reply(200, trip());
    await openTrip({ warehouseId: "wh-1", idempotencyKey: "k-open" });
    await loadTripCarton({ tripId: "trip-1", lpn: "LPN-1", idempotencyKey: "k-load" });
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ warehouseId: "wh-1" });
    expect(http.history.post[0]?.headers?.["Idempotency-Key"]).toBe("k-open");
    expect(JSON.parse(String(http.history.post[1]?.data))).toEqual({ lpn: "LPN-1" });
  });

  it("places a carton in the scanned bin", async () => {
    http.onPost("/putaway-trips/trip-1/placements").reply(200, trip({ status: "IN_PROGRESS" }));
    await placeTripCarton({
      tripId: "trip-1",
      values: { lpn: "LPN-1", locationCode: "A-01" },
      idempotencyKey: "k-place",
    });
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      locationCode: "A-01",
      lpn: "LPN-1",
    });
  });

  it("uses the BE paths for unload, depart, reassign, close and force close", async () => {
    http.onAny().reply(200, trip());
    await getTrip("trip-1");
    await unloadTripCarton({ tripId: "trip-1", lpn: "LPN-1" });
    await departTrip({ tripId: "trip-1" });
    await reassignTripCarton({ tripId: "trip-1", lpn: "LPN-1" });
    await closeTrip({ tripId: "trip-1" });
    await forceCloseTrip({ tripId: "trip-1" });
    expect(http.history.get[0]?.url).toBe("/putaway-trips/trip-1");
    expect(http.history.delete[0]?.url).toBe("/putaway-trips/trip-1/cartons/LPN-1");
    expect(http.history.post.map((r) => r.url)).toEqual([
      "/putaway-trips/trip-1/departure",
      "/putaway-trips/trip-1/cartons/LPN-1/reassignment",
      "/putaway-trips/trip-1/closure",
      "/putaway-trips/trip-1/forced-closure",
    ]);
  });
});
