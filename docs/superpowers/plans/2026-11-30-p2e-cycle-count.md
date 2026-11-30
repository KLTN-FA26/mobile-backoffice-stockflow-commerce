# P2e — Kiểm kê (người đếm)

Nhân viên kho là người đếm (docs 20 §2; web `CYCLE_COUNT_PERMISSIONS`: READ / UPDATE = người đếm, CREATE = lập phiếu,
APPROVE = sổ sách, đếm lại, huỷ). Web: `features/inventory/cycle-count-*`, trang workspace `cycle-counts`.

## Phạm vi

- `warehouse/inventory/cycle-counts`: danh sách phiếu, lọc kho (điền sẵn kho mặc định, N9) + một trạng thái; cuộn vô hạn.
- `warehouse/inventory/cycle-counts/[id]` (trạm): thẻ phiếu (nguồn, kho, ngày, đã đếm, kiểm mù, người đếm…), thẻ quét một ô
  (vị trí → LPN từng thùng; có mặt / thêm ngoài phiếu / sai vị trí — logic `CycleCountScan` web, chặn LPN trùng đang gửi),
  thẻ từng thùng (kết quả, sổ sách + chênh lệch khi BE trả, điều chỉnh, "Không thấy"), "Nộp phiếu" khoá tới khi đếm hết
  (docs 20 §4.2 c7) + xác nhận.
- Kiểm mù (BR-07): người đếm không thấy sổ; câu "Số sổ sách và ghi chú của phiếu được ẩn với người đếm."
- Hub Kho thêm mục "Kiểm kê" (`inventory-cycle-counts:VIEW_PAGE`, như trang workspace web).

## Ngoài phạm vi (quyết định)

Lập phiếu, huỷ phiếu, yêu cầu đếm lại (CREATE / APPROVE — quản lý kho) làm trên web; phiếu đã nộp hiện câu
"Huỷ phiếu và yêu cầu đếm lại do quản lý kho thực hiện trên web.".

## Domain (port-manifest)

verbatim: `constants/cycle-count.ts`, `cycle-count-{schemas,types,lifecycle,selectors,errors}.ts`; adapted:
`cycle-count-{api,queries,mutations}.ts` (queries thêm `useCycleCountList` cuộn vô hạn cùng root), test của
schemas/selectors/lifecycle/errors (fixture ở `__fixtures__/cycle-count.ts`).
