import { PACKAGE_STATUS_DISPLAY } from "@/constants";

import { statusLabelVi } from "./status-map";

// One-step carton check (owner decision, web PR 432): CHECKED = only the LPN scanned, LABELED = carton done
describe("carton status wording", () => {
  it("Checked says only the LPN was scanned; Labeled says the carton is checked", () => {
    expect(statusLabelVi(PACKAGE_STATUS_DISPLAY.CHECKED)).toBe("Đã quét LPN");
    expect(statusLabelVi(PACKAGE_STATUS_DISPLAY.LABELED)).toBe("Đã kiểm");
    expect(statusLabelVi(PACKAGE_STATUS_DISPLAY.TO_CHECK)).toBe("Chờ kiểm");
  });

  it("no carton status is still called 'dán nhãn'", () => {
    for (const status of Object.values(PACKAGE_STATUS_DISPLAY)) {
      expect(statusLabelVi(status)).not.toMatch(/dán nhãn/i);
    }
  });
});
