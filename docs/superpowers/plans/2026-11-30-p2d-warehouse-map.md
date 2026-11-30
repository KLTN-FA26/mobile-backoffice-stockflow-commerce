# P2d — Bản đồ kho (chỉ xem) cho nhân viên kho

Yêu cầu chủ dự án 2026-11-30: "thằng warehouse staff cho nó xem map ở mobile". Web đã có bản đồ 2D/3D (`features/warehouse-map`);
WAREHOUSE_STAFF có `warehouse-locations:VIEW_PAGE/READ` và `inventory-stock-packages:READ` (BE seed baseline).

## Phạm vi

- Màn `warehouse/warehouse-map`: chọn kho (kho mặc định N9, param `warehouseId`) → mặt bằng 2D SVG (`react-native-svg`, đã có trong
  Expo Go) theo mét: sàn + lưới + thước, khu vực, kệ (màu zone, ô bin tầng thấp nhất, mặt lấy hàng), tường/cửa, chấm trạng thái.
- Phóng to / thu nhỏ bằng nút, cuộn hai chiều (không hover / Ctrl-lăn trên điện thoại).
- Danh sách kệ + khu vực có ô tìm (cách chọn có a11y: hình SVG không tới được bằng VoiceOver/TalkBack, kệ 1 m chỉ vài điểm ảnh lúc vừa khung).
- Sheet chi tiết (web `PlaceDetailDialog`): trạng thái, trạng thái hiệu lực, vị trí, zone, mặt lấy hàng / mã vị trí, tầng × bin.
- Chạm bin (hoặc khu chứa hàng) → hàng trong vị trí (`GET /inventory/stock-packages/location-summary`, web `LocationContents`).
- Vị trí ngừng dùng ẩn mặc định, công tắc "Hiện vị trí ngừng dùng (n)" như web (BR-07).

## Ngoài phạm vi (quyết định)

- Chế độ sửa bản đồ (Konva), đổi trạng thái kệ/khu (`warehouse-locations:UPDATE` — Quản lý kho), in nhãn vị trí (D4): làm trên web.
- 3D (cần `expo-gl` + `three` + `@react-three/fiber` — nặng, không cần cho việc xem vị trí).
- Gợi ý vị trí (slotting) vẫn ComingSoon (D2).

## Domain (port-manifest)

verbatim: `schemas.ts`, `selectors.ts`, `api-cartons.ts`; adapted: `types.ts`, `api.ts`, `queries.ts`, `__fixtures__/layout.ts`,
`selectors.test.ts`, `schemas.contract.test.ts`. Không có `lifecycle.ts` (màn chỉ đọc, không có chuyển trạng thái).
