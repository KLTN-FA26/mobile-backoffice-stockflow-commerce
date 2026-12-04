import {
  LINE_A_ID,
  apiCarton,
  checkedCarton,
  labeledCarton,
  printedCarton,
  printedSession,
  startedSession,
} from "./__fixtures__/carton-check";
import { toCartonCheckSession } from "./carton-check-api";
import {
  cartonPhase,
  cartonProgress,
  completionReadiness,
  findCarton,
  lineCartonUnits,
  removedCartons,
  sortedCartons,
} from "./carton-check-selectors";

import type { CartonCheckSessionDto } from "./carton-check-types";

const session = (dto: CartonCheckSessionDto) => toCartonCheckSession(dto);

describe("completionReadiness — docs 08 §4.4 bước 8, BE-1 (in bộ mẫu in, không quét)", () => {
  it("(1) bộ mẫu in chưa in → chưa 'Đã kiểm thùng' được (BE PACK_PRINT_SET_NOT_PRINTED)", () => {
    const ready = completionReadiness(session(printedSession({ printSet: null })));
    expect(ready.printed).toBe(false);
    expect(ready.canFull).toBe(false);
    expect(ready.canPartial).toBe(false);
  });

  it("(2) thùng nhận thêm chưa có nhãn → chặn (BE LABEL_NOT_PRINTED)", () => {
    const base = printedSession();
    const ready = completionReadiness(
      session({
        ...base,
        cartons: [...base.cartons, apiCarton({ packageNo: 3, lpn: "LPN000003" })],
      }),
    );
    expect(ready.unlabeled.map((c) => c.lpn)).toEqual(["LPN000003"]);
    expect(ready.canFull).toBe(false);
  });

  it("(3) nhãn hiện tại chưa in (in lại, đổi địa chỉ, nhãn kiểu cũ) → chặn (BE LABEL_REPRINT_NEEDED)", () => {
    const base = printedSession();
    const ready = completionReadiness(
      session({
        ...base,
        cartons: [printedCarton(), printedCarton({ ...base.cartons[1], needsReprint: true })],
      }),
    );
    expect(ready.needsReprint.map((c) => c.lpn)).toEqual(["LPN000002"]);
    expect(ready.canFull).toBe(false);
    expect(ready.canPartial).toBe(false);
  });

  it("(4) không còn thùng nào để giao → chặn (BE PACK_NOTHING_TO_SHIP)", () => {
    const ready = completionReadiness(
      session(
        printedSession({
          cartons: [apiCarton({ status: "REMOVED", removalReason: "DAMAGED" })],
        }),
      ),
    );
    expect(ready.toShip).toEqual([]);
    expect(ready.canFull).toBe(false);
    expect(ready.canPartial).toBe(false);
  });

  it("(5) đã in, đủ số cái, thùng chưa 'Đã kiểm' (To Check) vẫn hoàn tất được — không ai quét", () => {
    const ready = completionReadiness(session(printedSession()));
    expect(ready.toShip).toHaveLength(2);
    expect(ready.missing).toEqual([]);
    expect(ready.canFull).toBe(true);
    expect(ready.canPartial).toBe(false);
  });

  it("(6) thiếu số cái (thùng bị loại) → chỉ giao được một phần; số cái đếm từ thùng, không từ labeledUnits", () => {
    const base = printedSession();
    const ready = completionReadiness(
      session({
        ...base,
        cartons: [
          apiCarton({ status: "REMOVED", removalReason: "DAMAGED" }),
          ...base.cartons.slice(1),
        ],
      }),
    );
    expect(ready.missing).toEqual([
      { orderLineId: LINE_A_ID, sku: "TEE-BLK-M", units: 0, wantedUnits: 10 },
    ]);
    expect(ready.canFull).toBe(false);
    expect(ready.canPartial).toBe(true);
  });

  it("thùng đã vào shipment không tính vào shipment kế tiếp, nhưng số cái của nó tính vào dòng (BE unitsOf)", () => {
    const ready = completionReadiness(
      session(
        printedSession({
          cartons: [labeledCarton({ shipmentId: "s-1" })],
        }),
      ),
    );
    expect(ready.toShip).toEqual([]);
    expect(ready.missing.map((line) => line.sku)).toEqual(["MUG-WHT-11"]);
    expect(ready.canFull).toBe(false);
  });

  it("dòng không còn cần (wantedUnits = 0) không bị tính thiếu", () => {
    const base = printedSession();
    const ready = completionReadiness(
      session({ ...base, lines: base.lines.map((line) => ({ ...line, wantedUnits: 0 })) }),
    );
    expect(ready.missing).toEqual([]);
  });

  it("lineCartonUnits cộng số cái của thùng chưa loại của dòng", () => {
    expect(lineCartonUnits(session(printedSession()), LINE_A_ID)).toBe(10);
  });
});

describe("cartonPhase — Chưa kiểm / Đã kiểm / Cần in lại nhãn", () => {
  const phase = (dto: ReturnType<typeof apiCarton>) =>
    cartonPhase(session(startedSession({ cartons: [dto] })).cartons[0] ?? never());
  const never = (): never => {
    throw new Error("no carton");
  };

  it("To Check = Chưa kiểm; Labeled = Đã kiểm; cần in nhãn thắng; đã loại không có chữ riêng", () => {
    expect(phase(printedCarton())).toBe("toCheck");
    expect(phase(labeledCarton())).toBe("checked");
    expect(phase(printedCarton({ needsReprint: true }))).toBe("needsReprint");
    expect(phase(apiCarton({ status: "REMOVED", removalReason: "DAMAGED" }))).toBeNull();
  });
});

describe("lineCartonUnits", () => {
  it("cộng số cái các thùng chưa loại của dòng (đã vào shipment hay chưa)", () => {
    const view = session(
      startedSession({
        cartons: [
          printedCarton(),
          labeledCarton({ packageNo: 2, lpn: "LPN000002", shipmentId: "s-1" }),
          apiCarton({
            packageNo: 3,
            lpn: "LPN000003",
            status: "REMOVED",
            removalReason: "DAMAGED",
          }),
        ],
      }),
    );
    expect(lineCartonUnits(view, LINE_A_ID)).toBe(20);
  });
});

describe("findCarton / removedCartons / sortedCartons", () => {
  const mixed = session(
    startedSession({
      cartons: [
        labeledCarton({ packageNo: 3, lpn: "LPN000003" }),
        checkedCarton({ packageNo: 2, lpn: "LPN000002" }),
        apiCarton({ packageNo: 1, lpn: "LPN000001" }),
        apiCarton({ packageNo: 4, lpn: "LPN000004", status: "REMOVED", removalReason: "DAMAGED" }),
      ],
    }),
  );

  it("đã kiểm = đã qua 'Đã kiểm thùng' (Labeled); thùng Removed tách riêng", () => {
    expect(cartonProgress(mixed)).toEqual({ total: 3, checked: 1, removed: 1 });
  });

  it("tìm thùng theo LPN không phân biệt hoa thường", () => {
    expect(findCarton(mixed, " lpn000002 ")?.packageNo).toBe(2);
    expect(findCarton(mixed, "LPN999999")).toBeUndefined();
  });

  it("thùng xếp theo số thứ tự; thùng đã loại liệt kê riêng", () => {
    expect(sortedCartons(mixed).map((c) => c.packageNo)).toEqual([1, 2, 3, 4]);
    expect(removedCartons(mixed).map((c) => c.lpn)).toEqual(["LPN000004"]);
  });
});
