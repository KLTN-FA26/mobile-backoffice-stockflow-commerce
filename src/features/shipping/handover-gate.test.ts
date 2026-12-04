import { blockedOrder, ftlLoad } from "./__fixtures__/ftl-load";
import { loadShipment, parcel } from "./__fixtures__/load";
import { documentPack } from "./__fixtures__/pack";
import { handoverBlockers } from "./handover-gate";
import { isPackCurrent, isPackOutdated, packMissing, reprintCount } from "./handover-pack";

/** A booked vehicle that can go: driver, plate, waybill, a current pack, no carton to reprint. */
const ready = (patch = {}) =>
  ftlLoad({ status: "VEHICLE_BOOKED", waybillNo: "VD-1", documentPack: documentPack(), ...patch });

describe("handoverBlockers — vì sao nút bàn giao khoá (R7, BR-18, BE-2: không quét)", () => {
  it("đã in bộ, có tài xế / biển số / mã vận đơn, không đơn bị chặn → không có lý do", () => {
    expect(handoverBlockers(ready())).toEqual([]);
  });

  it("không còn lý do 'chưa quét' hay 'còn kiện phải dỡ': kiện chưa lên xe vẫn bàn giao được", () => {
    const kinds = handoverBlockers(
      ready({
        shipments: [
          loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", false), parcel("PKG-SO-1-2", false)]),
        ],
      }),
    ).map((b) => b.kind);
    expect(kinds).toEqual([]);
  });

  it("chưa in bộ chứng từ là một lý do; in rồi mà chuyến đã đổi là lý do khác", () => {
    expect(handoverBlockers(ready({ documentPack: null }))).toEqual([{ kind: "documents" }]);
    expect(handoverBlockers(ready({ documentPack: documentPack({ current: false }) }))).toEqual([
      { kind: "documentsOutdated" },
    ]);
  });

  it("thiếu mã vận đơn / tài xế / biển số: mỗi thứ một lý do (BE 409 LOAD_*_MISSING)", () => {
    expect(handoverBlockers(ready({ waybillNo: undefined }))).toEqual([{ kind: "waybill" }]);
    expect(handoverBlockers(ready({ waybillNo: "" }))).toEqual([{ kind: "waybill" }]);
    expect(handoverBlockers(ready({ driverName: undefined }))).toEqual([{ kind: "driver" }]);
    expect(handoverBlockers(ready({ vehiclePlate: undefined }))).toEqual([{ kind: "plate" }]);
  });

  it("thùng cần in lại nhãn: số thùng và mã; liệt kê vài mã, phần còn lại ghi 'và N thùng khác'", () => {
    const parcels = Array.from({ length: 8 }, (_, i) =>
      parcel(`PKG-SO-1-${i + 1}`, false, { needsReprint: true }),
    );
    const [first] = handoverBlockers(ready({ shipments: [loadShipment("SO-1-S1", parcels)] }));
    expect(first).toMatchObject({ kind: "reprint", count: 8, more: 3 });
    expect(first && "codes" in first ? first.codes : []).toHaveLength(5);
  });

  it("từng đơn chưa được phép đi là một lý do riêng", () => {
    const order = blockedOrder();
    expect(handoverBlockers(ready({ handoverWarnings: [order] }))).toEqual([
      { kind: "order", order },
    ]);
  });

  it("chưa có lô là lý do (BE 409 LOAD_EMPTY)", () => {
    expect(handoverBlockers(ready({ shipments: [], shipmentCount: 0 }))).toEqual([
      { kind: "empty" },
    ]);
  });
});
