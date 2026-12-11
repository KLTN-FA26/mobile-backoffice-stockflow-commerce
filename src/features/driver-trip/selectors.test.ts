import { DRIVER_TRIP_LINKS } from "@/constants/mobile/driver-trip";

import { onTheRoad, readyToReturn, stop, tripRow } from "./__fixtures__/trip";
import { arrivedCount, stopCallUrl, stopMapUrl, tripSizeLine, vehicleLine } from "./selectors";

describe("driver trip selectors", () => {
  it("vehicleLine joins what is there, nothing → undefined", () => {
    expect(vehicleLine(tripRow())).toBe("51C-123.45 · Xe tải 2,5 tấn");
    expect(vehicleLine(tripRow({ vehicleTypeName: null }))).toBe("51C-123.45");
    expect(vehicleLine(tripRow({ vehiclePlate: " ", vehicleTypeName: undefined }))).toBeUndefined();
  });

  it("tripSizeLine says stops and cartons", () => {
    expect(tripSizeLine(tripRow())).toBe("2 điểm giao · 12 thùng");
  });

  it("arrivedCount counts the stops reached", () => {
    expect(arrivedCount(onTheRoad())).toBe(0);
    expect(arrivedCount(readyToReturn())).toBe(2);
  });

  it("stopMapUrl searches the address; no address, no link", () => {
    expect(stopMapUrl(stop())).toBe(DRIVER_TRIP_LINKS.map("12 Lê Lợi, Quận 1, TP.HCM"));
    expect(stopMapUrl(stop())).toContain(encodeURIComponent("Lê Lợi"));
    expect(stopMapUrl(stop({ deliveryAddress: "  " }))).toBeUndefined();
    expect(stopMapUrl(stop({ deliveryAddress: null }))).toBeUndefined();
  });

  it("stopCallUrl dials the digits; no digit, no link", () => {
    expect(stopCallUrl(stop())).toBe("tel:0901234567");
    expect(stopCallUrl(stop({ receiverPhone: "+84 901 234 567" }))).toBe("tel:+84901234567");
    expect(stopCallUrl(stop({ receiverPhone: "không có" }))).toBeUndefined();
    expect(stopCallUrl(stop({ receiverPhone: undefined }))).toBeUndefined();
  });
});
