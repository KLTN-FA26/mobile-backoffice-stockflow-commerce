import { PAGE_SIZE } from "@/constants";

import { api } from "@/lib/api/client";

import {
  QUEUE_PATH,
  checkedCarton,
  queueRow,
  startedSession,
} from "./__fixtures__/carton-check";
import { printedSession } from "./__fixtures__/printed-session";
import { apiTask, bePage } from "./__fixtures__/task";
import * as cartonApi from "./carton-check-api";
import {
  completeCartonCheck,
  displaySessionStatus,
  getCartonCheckSession,
  getScanPreview,
  listCartonCheckQueue,
  removeCarton,
  startCartonCheck,
} from "./carton-check-api";

afterEach(() => jest.restoreAllMocks());

describe("hàng chờ kiểm thùng — GET /fulfillment/packing-queue", () => {
  it("gửi page (0-based) + size; không gửi status / warehouseId khi trống; đổi status sang nhãn docs", async () => {
    const get = jest.spyOn(api, "get").mockResolvedValueOnce({
      data: bePage([queueRow(), queueRow({ status: "IN_PROGRESS", startedBy: "u1" })]),
    });
    const page = await listCartonCheckQueue({});
    expect(get.mock.calls[0]?.[0]).toBe(QUEUE_PATH);
    expect(get.mock.calls[0]?.[1]).toMatchObject({
      params: { page: 0, size: PAGE_SIZE.md, status: undefined, warehouseId: undefined },
    });
    expect(page.items.map((row) => row.status)).toEqual(["Pending", "In Progress"]);
  });

  it("truyền kho + trạng thái đã lọc", async () => {
    const get = jest.spyOn(api, "get").mockResolvedValueOnce({ data: bePage([]) });
    await listCartonCheckQueue({ page: 2, size: 50, warehouseId: "wh-1", status: "IN_PROGRESS" });
    expect(get.mock.calls[0]?.[1]).toMatchObject({
      params: { page: 2, size: 50, warehouseId: "wh-1", status: "IN_PROGRESS" },
    });
  });

  it("response theo hợp đồng cũ (packStatus / packageCount) → từ chối, không trả dữ liệu chưa validate", async () => {
    jest.spyOn(api, "get").mockResolvedValueOnce({
      data: bePage([{ taskId: "t", orderId: "o", packStatus: "PACKING", packageCount: 1 }]),
    });
    await expect(listCartonCheckQueue({})).rejects.toThrow();
  });
});

describe("phiên kiểm thùng", () => {
  it("GET packing-session: đổi trạng thái phiên và thùng sang tên nguyên văn docs", async () => {
    const get = jest.spyOn(api, "get").mockResolvedValueOnce({
      data: startedSession({ cartons: [checkedCarton()] }),
    });
    const session = await getCartonCheckSession("t-1");
    expect(get.mock.calls[0]?.[0]).toBe("/fulfillment/tasks/t-1/packing-session");
    expect(session.status).toBe("In Progress");
    expect(session.cartons[0]?.status).toBe("Checked");
  });

  it("trạng thái phiên lạ → Unknown", () => {
    expect(displaySessionStatus("PACKING")).toBe("Unknown");
    expect(displaySessionStatus("COMPLETED")).toBe("Completed");
  });

  it("POST packing-start không body", async () => {
    const post = jest.spyOn(api, "post").mockResolvedValueOnce({ data: startedSession() });
    const session = await startCartonCheck("t-1");
    expect(post).toHaveBeenCalledWith("/fulfillment/tasks/t-1/packing-start");
    expect(session.status).toBe("In Progress");
  });

  it("BE-1: bộ mẫu in đã in → printSet có người in; chưa in → null; mobile không còn hai hàm quét ghi", async () => {
    jest.spyOn(api, "get").mockResolvedValueOnce({ data: printedSession() });
    const printed = await getCartonCheckSession("t-1");
    expect(printed.printSet).toMatchObject({ count: 2, printedByName: "Hoàng Anh Tuấn" });
    jest.spyOn(api, "get").mockResolvedValueOnce({ data: startedSession({ printSet: null }) });
    expect((await getCartonCheckSession("t-1")).printSet).toBeNull();
    // Hai endpoint quét cũ còn ở BE nhưng app không gọi nữa
    expect(cartonApi).not.toHaveProperty("checkCarton");
    expect(cartonApi).not.toHaveProperty("verifyCartonLabel");
  });
});

describe("Thử quét — GET scan-preview (chỉ đọc)", () => {
  it("gửi ?code=, parse câu trả lời; không gọi POST nào", async () => {
    const get = jest.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        kind: "LABEL",
        code: "SO-1-C3-V2",
        scannedVersion: 2,
        currentVersion: 2,
        current: true,
        orderNumber: "SO-1",
        packageNo: 3,
        inThisContext: true,
      },
    });
    const post = jest.spyOn(api, "post");
    const put = jest.spyOn(api, "put");
    const preview = await getScanPreview({ taskId: "t-1", code: "SO-1-C3-V2" });
    expect(get.mock.calls[0]?.[0]).toBe("/fulfillment/tasks/t-1/scan-preview");
    expect(get.mock.calls[0]?.[1]).toMatchObject({ params: { code: "SO-1-C3-V2" } });
    expect(preview).toMatchObject({ kind: "LABEL", packageNo: 3, inThisContext: true });
    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it("kind lạ → UNKNOWN; field vắng không làm hỏng", async () => {
    jest.spyOn(api, "get").mockResolvedValueOnce({ data: { kind: "SOMETHING_NEW" } });
    expect(await getScanPreview({ taskId: "t-1", code: "x" })).toMatchObject({
      kind: "UNKNOWN",
      inThisContext: false,
    });
  });
});

describe("loại thùng", () => {
  it("POST removal: có ghi chú thì gửi {note}, không thì không body", async () => {
    const post = jest.spyOn(api, "post").mockResolvedValue({ data: startedSession() });
    await removeCarton({ taskId: "t-1", lpn: "LPN000001", note: "móp góc" });
    await removeCarton({ taskId: "t-1", lpn: "LPN000001" });
    expect(post.mock.calls[0]).toEqual([
      "/fulfillment/tasks/t-1/cartons/LPN000001/removal",
      { note: "móp góc" },
    ]);
    expect(post.mock.calls[1]).toEqual([
      "/fulfillment/tasks/t-1/cartons/LPN000001/removal",
      undefined,
    ]);
  });
});

describe("hoàn tất — POST packing-completion", () => {
  it("đủ thùng: gửi requestId, partial = false, không ghi chú; đổi trạng thái task sang nhãn docs", async () => {
    const post = jest.spyOn(api, "post").mockResolvedValueOnce({
      data: apiTask({ pickStatus: "PICKED", packStatus: "COMPLETED", shipmentId: "s-1" }),
    });
    const task = await completeCartonCheck({ taskId: "t-1", requestId: "r-1", partial: false });
    expect(post).toHaveBeenCalledWith(`/fulfillment/tasks/t-1/packing-completion`, {
      requestId: "r-1",
      partial: false,
      note: undefined,
    });
    expect(task).toMatchObject({ packStatus: "Completed", shipmentId: "s-1" });
  });

  it("giao một phần: gửi note; phiên ở lại In Progress", async () => {
    const post = jest.spyOn(api, "post").mockResolvedValueOnce({
      data: apiTask({ pickStatus: "PICKED", packStatus: "IN_PROGRESS", shipmentId: "s-2" }),
    });
    const task = await completeCartonCheck({
      taskId: "t-1",
      requestId: "r-2",
      partial: true,
      note: "Thùng hỏng đã loại",
    });
    expect(post.mock.calls[0]?.[1]).toMatchObject({ partial: true, note: "Thùng hỏng đã loại" });
    expect(task.packStatus).toBe("In Progress");
  });

  it("note chỉ gửi khi giao một phần", async () => {
    const post = jest.spyOn(api, "post").mockResolvedValueOnce({
      data: apiTask({ packStatus: "COMPLETED" }),
    });
    await completeCartonCheck({ taskId: "t-1", requestId: "r-1", partial: false, note: "bỏ qua" });
    expect(post.mock.calls[0]?.[1]).toMatchObject({ note: undefined });
  });

  it("còn đợt BEFORE_DELIVERY chưa thu: câu trả lời 200 kèm paymentDue (cảnh báo, không chặn)", async () => {
    jest.spyOn(api, "post").mockResolvedValueOnce({
      data: apiTask({
        packStatus: "COMPLETED",
        shipmentId: "s-1",
        paymentDue: { amountDueBeforeHandover: 2500000, currency: "VND" },
      }),
    });
    const task = await completeCartonCheck({ taskId: "t-1", requestId: "r-1", partial: false });
    expect(task.paymentDue).toEqual({ amountDueBeforeHandover: 2500000, currency: "VND" });
  });
});
