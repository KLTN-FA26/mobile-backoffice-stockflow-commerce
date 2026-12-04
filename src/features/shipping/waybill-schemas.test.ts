import {
  beWaybillImportLineSchema,
  beWaybillImportPageSchema,
  beWaybillImportSchema,
} from "./waybill-schemas";

describe("beWaybillImportLineSchema — một dòng của file", () => {
  it("parse dòng hợp lệ; ô trống của file vắng hết", () => {
    const line = beWaybillImportLineSchema.parse({ line: 2, outcome: "NEW" });
    expect(line).toMatchObject({ line: 2, outcome: "NEW" });
    expect(line.waybillNo).toBeUndefined();
    expect(line.problem).toBeUndefined();
  });

  it("NC-1 / NC-2: một dòng là một lần đặt xe — biển số, tài xế, SĐT, giá và mã vận đơn hệ thống tạo", () => {
    const line = beWaybillImportLineSchema.parse({
      line: 2,
      loadCode: "LD-1",
      waybillNo: "SFC-HAN-261204-007-7",
      vehiclePlate: "51C-123.45",
      driverName: "An",
      driverPhone: "0901234567",
      agreedPrice: "1500000",
      outcome: "NEW",
    });
    expect(line).toMatchObject({
      waybillNo: "SFC-HAN-261204-007-7",
      agreedPrice: "1500000",
      outcome: "NEW",
    });
    // No carrier in the line, and nobody holds a waybill number any more (no "duplicate in carrier")
    expect(line).not.toHaveProperty("holderCode");
  });

  it("dòng lỗi: lý do mới (giá, kế hoạch chưa chốt, đang xếp); lý do / kết quả lạ → UNKNOWN", () => {
    for (const problem of ["INVALID_PRICE", "PLAN_NOT_CONFIRMED", "LOAD_LOADING"]) {
      expect(beWaybillImportLineSchema.parse({ line: 3, outcome: "ERROR", problem }).problem).toBe(
        problem,
      );
    }
    // Imports of before 04/12/2026 still read
    expect(
      beWaybillImportLineSchema.parse({
        line: 3,
        outcome: "ERROR",
        problem: "DUPLICATE_IN_CARRIER",
      }).problem,
    ).toBe("DUPLICATE_IN_CARRIER");
    const strange = beWaybillImportLineSchema.parse({
      line: 4,
      outcome: "MAYBE",
      problem: "NEW_ONE",
    });
    expect(strange).toMatchObject({ outcome: "UNKNOWN", problem: "UNKNOWN" });
  });

  it("số dòng phải là số nguyên ≥ 1 (dòng tiêu đề là dòng 1)", () => {
    expect(() => beWaybillImportLineSchema.parse({ line: 0, outcome: "NEW" })).toThrow();
    expect(() => beWaybillImportLineSchema.parse({ line: 1.5, outcome: "NEW" })).toThrow();
    expect(() => beWaybillImportLineSchema.parse({ outcome: "NEW" })).toThrow();
  });
});

describe("beWaybillImportSchema — xem trước / kết quả nhập", () => {
  const preview = {
    rowsTotal: 2,
    rowsApplied: 1,
    rowsRejected: 1,
    lines: [
      { line: 2, outcome: "NEW", loadCode: "LD-1" },
      { line: 3, outcome: "ERROR", problem: "LOAD_NOT_FOUND" },
    ],
  };

  it("xem trước không có importId (chưa ghi gì)", () => {
    const parsed = beWaybillImportSchema.parse(preview);
    expect(parsed.importId).toBeUndefined();
    expect(parsed.lines.map((l) => l.outcome)).toEqual(["NEW", "ERROR"]);
    expect(parsed).toMatchObject({ rowsTotal: 2, rowsApplied: 1, rowsRejected: 1 });
  });

  it("kết quả đã nhập có importId, tên file, người tải và thời điểm", () => {
    const parsed = beWaybillImportSchema.parse({
      ...preview,
      importId: "imp-1",
      fileName: "waybills.csv",
      uploadedBy: "u1",
      uploadedAt: "2026-11-10T03:00:00Z",
    });
    expect(parsed).toMatchObject({ importId: "imp-1", fileName: "waybills.csv" });
  });

  it("thiếu số dòng hoặc mảng dòng → lỗi", () => {
    const { lines: _lines, ...noLines } = preview;
    expect(() => beWaybillImportSchema.parse(noLines)).toThrow();
    const { rowsTotal: _rowsTotal, ...noTotal } = preview;
    expect(() => beWaybillImportSchema.parse(noTotal)).toThrow();
  });
});

describe("beWaybillImportPageSchema — danh sách các lần nhập", () => {
  it("parse trang; importId là bắt buộc ở từng dòng", () => {
    const row = { importId: "imp-1", rowsTotal: 3, rowsApplied: 3, rowsRejected: 0 };
    const page = (items: unknown[]) => ({
      items,
      page: 0,
      size: 15,
      totalElements: items.length,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    expect(beWaybillImportPageSchema.parse(page([row])).items[0]).toMatchObject({
      importId: "imp-1",
      rowsApplied: 3,
    });
    const { importId: _importId, ...noId } = row;
    expect(() => beWaybillImportPageSchema.parse(page([noId]))).toThrow();
  });
});
