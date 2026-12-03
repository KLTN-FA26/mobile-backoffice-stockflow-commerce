import { CARTON_PAIR_LABELS as P } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";

import { cartonCheckErrorMessage, isStaleCartonCheckError } from "./carton-check-errors";
import { pairFieldErrorMessage } from "./carton-pair-errors";
import { CARTON_PAIR_RETRY_MS, isTransientSend, sendWithRetry } from "./carton-pair-retry";

const refusal = (code: string, details?: Record<string, unknown>, status = 409) =>
  new ApiError(status, code, "x", undefined, undefined, undefined, undefined, details);

describe("câu báo ô quét kiểm thùng — SPEC-0212 §1.2", () => {
  it.each([
    ["LABEL_SCANNED_AS_LPN", "Đây là mã nhãn — hãy quét mã LPN ở ô trên"],
    ["LPN_SCANNED_AS_LABEL", P.errors.LPN_SCANNED_AS_LABEL],
    ["LPN_NOT_SCANNED_FIRST", "Hãy quét LPN trước"],
    ["ORDER_ALREADY_LOADING", "Đơn đã lên xe, không huỷ hay đổi địa chỉ được"],
    ["LABEL_NOT_IN_SESSION", P.errors.LABEL_NOT_IN_SESSION],
    ["LABEL_NOT_FOR_CARTON", "Nhãn của thùng khác"],
    ["LABEL_CARTON_REMOVED", P.errors.LABEL_CARTON_REMOVED],
    ["LABEL_NOT_PRINTED", P.errors.LABEL_NOT_PRINTED],
  ])("%s → câu ngắn của SPEC", (code, text) => {
    expect(cartonCheckErrorMessage(refusal(code))).toBe(text);
  });

  it("nhãn cũ nêu phiên bản đã quét (từ mã) và phiên bản mới (từ BE)", () => {
    const error = refusal("LABEL_VOIDED", { currentVersion: 2 });
    expect(cartonCheckErrorMessage(error, { scannedCode: "SO-1-C3-V1" })).toBe(
      "Nhãn cũ (v1). Dùng nhãn mới v2, bóc nhãn cũ.",
    );
  });

  it("nhãn đã dán cho thùng khác nêu LPN khi BE gửi", () => {
    expect(cartonCheckErrorMessage(refusal("LABEL_ALREADY_BOUND", { lpn: "LPN9" }))).toBe(
      "Nhãn này đã dán cho thùng LPN9.",
    );
    expect(cartonCheckErrorMessage(refusal("LABEL_ALREADY_BOUND"))).toBe(
      P.errors.LABEL_ALREADY_BOUND(),
    );
  });

  it("thùng lạ ở ô trên dùng câu ngắn của SPEC thay câu dài của web", () => {
    const error = refusal("CARTON_NOT_IN_TASK");
    expect(pairFieldErrorMessage(error, cartonCheckErrorMessage)).toBe(P.errors.CARTON_NOT_IN_TASK);
  });

  it("PACKING_SESSION_COMPLETED: câu như web, phiên đã xong → tải lại", () => {
    const error = refusal("PACKING_SESSION_COMPLETED");
    expect(cartonCheckErrorMessage(error)).toBe("Phiên kiểm đã xong — quét nhãn mới khi xếp xe");
    expect(isStaleCartonCheckError(error)).toBe(true);
  });

  it("thùng chưa in / đã loại: phiên đã cũ → tải lại", () => {
    expect(isStaleCartonCheckError(refusal("LABEL_NOT_PRINTED"))).toBe(true);
    expect(isStaleCartonCheckError(refusal("LABEL_CARTON_REMOVED"))).toBe(true);
    // Web (CARTON_CHECK_STALE_ERROR_CODES): an old label means the label was reprinted elsewhere → reload the session
    expect(isStaleCartonCheckError(refusal("LABEL_VOIDED"))).toBe(true);
    expect(isStaleCartonCheckError(refusal("LABEL_NOT_IN_SESSION"))).toBe(false);
  });
});

describe("sendWithRetry — tự thử lại im lặng", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("thử lại sau lỗi mạng / 5xx rồi thành công", async () => {
    const call = jest
      .fn<Promise<string>, []>()
      .mockRejectedValueOnce(refusal("NETWORK_ERROR", undefined, 0))
      .mockRejectedValueOnce(refusal("INTERNAL", undefined, 503))
      .mockResolvedValue("ok");
    const result = sendWithRetry(call, () => true);
    await jest.advanceTimersByTimeAsync(CARTON_PAIR_RETRY_MS[0] + CARTON_PAIR_RETRY_MS[1]);
    await expect(result).resolves.toBe("ok");
    expect(call).toHaveBeenCalledTimes(3);
  });

  it("lỗi 4xx không thử lại", async () => {
    const call = jest.fn().mockRejectedValue(refusal("LABEL_VOIDED"));
    await expect(sendWithRetry(call, () => true)).rejects.toMatchObject({ code: "LABEL_VOIDED" });
    expect(call).toHaveBeenCalledTimes(1);
    expect(isTransientSend(refusal("LABEL_VOIDED"))).toBe(false);
  });

  it("hết lần thử thì báo lỗi lên; màn đã đóng thì dừng ngay", async () => {
    const call = jest.fn().mockRejectedValue(refusal("NETWORK_ERROR", undefined, 0));
    const result = sendWithRetry(call, () => true);
    const settled = expect(result).rejects.toMatchObject({ status: 0 });
    await jest.advanceTimersByTimeAsync(CARTON_PAIR_RETRY_MS.reduce((a, b) => a + b, 0));
    await settled;
    expect(call).toHaveBeenCalledTimes(CARTON_PAIR_RETRY_MS.length + 1);
    const closed = jest.fn().mockRejectedValue(refusal("NETWORK_ERROR", undefined, 0));
    await expect(sendWithRetry(closed, () => false)).rejects.toBeDefined();
    expect(closed).toHaveBeenCalledTimes(1);
  });
});
