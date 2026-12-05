import { CARTON_PRINT_LABELS as P } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";

import { cartonCheckErrorMessage, isStaleCartonCheckError } from "./carton-check-errors";
import { PRINT_STALE_CODES, printErrorMessage } from "./carton-print-errors";

const err = (code: string, status = 409) => new ApiError(status, code, "en");

describe("printErrorMessage — 'Đã kiểm thùng' refused for want of a print (BE-1), said 'on the web'", () => {
  it("set not printed / carton without label / label to be printed again", () => {
    expect(printErrorMessage(err("PACK_PRINT_SET_NOT_PRINTED"))).toBe(
      P.errors.PACK_PRINT_SET_NOT_PRINTED,
    );
    expect(printErrorMessage(err("LABEL_NOT_PRINTED"))).toBe(P.errors.LABEL_NOT_PRINTED);
    expect(printErrorMessage(err("LABEL_REPRINT_NEEDED"))).toBe(P.errors.LABEL_REPRINT_NEEDED);
  });

  it("another code → undefined; cartonCheckErrorMessage uses it first and reloads the session", () => {
    expect(printErrorMessage(err("PACK_ORDER_ON_HOLD"))).toBeUndefined();
    expect(cartonCheckErrorMessage(err("PACK_PRINT_SET_NOT_PRINTED"))).toBe(
      "In bộ mẫu in trên web trước",
    );
    expect(cartonCheckErrorMessage(err("PACK_PRINT_SET_STALE"))).toBe(
      "Mẫu in đã cũ. Tạo lại mẫu in trên web",
    );
    for (const code of PRINT_STALE_CODES) expect(isStaleCartonCheckError(err(code))).toBe(true);
  });

  it("no sentence tells the user to press a print button here", () => {
    for (const text of Object.values(P.errors)) expect(text).not.toMatch(/bấm in|tải xuống/i);
  });
});
