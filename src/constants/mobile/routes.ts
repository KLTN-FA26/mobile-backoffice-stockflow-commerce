/**
 * Đường dẫn Expo Router của app mobile (không phải route web: web là `ADMIN_ROUTES` trong
 * `src/constants/routes.ts`). Nhóm `(app)`, `(tabs)` không xuất hiện trong URL.
 */
export const MOBILE_ROUTES = {
  /** Màn khởi động: chưa đăng nhập → đăng nhập; đã đăng nhập → tab Chức năng. */
  start: "/",
  login: "/login",
  /** Chọn kho làm việc ngay sau đăng nhập (N9). */
  selectWarehouse: "/select-warehouse",
  hubs: {
    /**
     * The root screen of the Chức năng and the Việc của tôi tabs: one path, two stacks that share every
     * route below it (`(functions,my-work)` group), so a screen opened from a tab goes back to that tab.
     */
    home: "/home",
    account: "/account",
    /** The driver's own tab, "Chuyến của tôi" (P4: shown only with `driver-trips:VIEW_PAGE`). */
    driver: "/driver",
  },
  driverTrips: {
    detail: (loadId: string) => `/driver/${encodeURIComponent(loadId)}`,
    /** P5: ghi kết quả giao của một điểm giao (hoặc xem kết quả đã ghi). */
    stop: (loadId: string, shipmentId: string) =>
      `/driver/${encodeURIComponent(loadId)}/stops/${encodeURIComponent(shipmentId)}`,
    /** P5: ghi sự cố vận chuyển rời trên đường (BR-53). */
    incident: (loadId: string) => `/driver/${encodeURIComponent(loadId)}/incident`,
  },
  receipts: {
    list: "/inbound/receipts",
    create: "/inbound/receipts/create",
    detail: (id: string) => `/inbound/receipts/${encodeURIComponent(id)}`,
    count: (id: string) => `/inbound/receipts/${encodeURIComponent(id)}/count`,
  },
  returns: {
    list: "/inbound/returns",
    create: "/inbound/returns/create",
    detail: (id: string) => `/inbound/returns/${encodeURIComponent(id)}`,
  },
  putaway: {
    list: "/inbound/putaway",
    task: (id: string) => `/inbound/putaway/${encodeURIComponent(id)}`,
    myTrip: "/inbound/putaway/trip",
    trip: (id: string) => `/inbound/putaway/trips/${encodeURIComponent(id)}`,
    /** One bin of a trip on its way: scan its cartons in (the bin was scanned on the trip). */
    tripBin: (tripId: string, code: string) =>
      `/inbound/putaway/trip-bin?tripId=${encodeURIComponent(tripId)}&code=${encodeURIComponent(code)}`,
  },
  inventory: {
    overview: "/warehouse/inventory",
    movements: "/warehouse/inventory/movements",
    adjustments: "/warehouse/inventory/adjustments",
    adjustment: (id: string) => `/warehouse/inventory/adjustments/${encodeURIComponent(id)}`,
    createAdjustment: "/warehouse/inventory/adjustments/create",
    cycleCounts: "/warehouse/inventory/cycle-counts",
    cycleCount: (id: string) => `/warehouse/inventory/cycle-counts/${encodeURIComponent(id)}`,
  },
  inventoryItems: {
    list: "/warehouse/inventory-items",
    detail: (id: string) => `/warehouse/inventory-items/${encodeURIComponent(id)}`,
  },
  warehouseMap: "/warehouse/warehouse-map",
  slotting: "/warehouse/slotting",
  moves: "/warehouse/moves",
  orders: { list: "/fulfillment/orders" },
  picking: {
    list: "/fulfillment/picking",
    task: (id: string) => `/fulfillment/picking/${encodeURIComponent(id)}`,
  },
  putBacks: "/fulfillment/put-backs",
  putBackLine: (lineId: string, warehouseId: string) =>
    `/fulfillment/put-backs/${encodeURIComponent(lineId)}?warehouseId=${encodeURIComponent(warehouseId)}`,
  packing: {
    list: "/fulfillment/packing",
    task: (id: string) => `/fulfillment/packing/${encodeURIComponent(id)}`,
  },
  shipments: { list: "/fulfillment/shipments" },
  loads: {
    list: "/fulfillment/loads",
    detail: (id: string) => `/fulfillment/loads/${encodeURIComponent(id)}`,
  },
  /**
   * A path opened inside the Việc của tôi tab. Every screen below the two work tabs' roots has one path, and a
   * plain path opens in Chức năng; the group prefix makes it open in this tab, so back returns here. Once a
   * screen is open, the screens it opens (plain paths) stay in the tab it is in.
   */
  inMyWork: (href: string) => `/(my-work)${href}`,
  scanner: "/scanner",
  /** The map over the screen that asked, lighting up one location (`focus`) — a putaway stop, a pick line. */
  placeMap: "/place-map",
  /** A putaway trip's whole route on the warehouse map, over the trip. */
  tripMap: (tripId: string) => `/trip-map?tripId=${encodeURIComponent(tripId)}`,
} as const;
