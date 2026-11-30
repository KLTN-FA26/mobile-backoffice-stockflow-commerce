# Kho làm việc: chọn một lần sau đăng nhập

Ngày: 2026-11-30 · Trạng thái: đã duyệt (2026-11-30) · Thay đổi nhỏ, nhưng chạm khoảng 10 màn

## Vì sao làm

Chủ dự án đề nghị: đăng nhập xong thì chọn kho trước rồi mới làm việc. Hiện tại nhiều màn bắt chọn kho riêng
(lấy hàng, kiểm thùng, trả về kệ, kiểm kê, chuyển vị trí, cất hàng, bản đồ kho), rất rườm rà. Nhân viên làm theo
ca và cả ca chỉ ở một kho, nên chỉ cần chọn kho một lần.

## Mục tiêu / không làm / tránh

- **Mục tiêu:** chọn kho đúng một lần sau đăng nhập. Mọi màn dùng kho đó. Muốn đổi kho thì đổi ở một chỗ, trên header.
- **Không làm:** không gửi `X-Warehouse-Id` (luật cũ giữ nguyên), không đổi API, không đổi phân quyền.
- **Tránh:** màn nào cũng còn đường cho đổi kho riêng, gây nhầm kho giữa các màn. Bị kẹt không vào được app khi không có kho nào.

## Các cách đã cân nhắc

| Cách | Trade-off | Kết luận |
| --- | --- | --- |
| **A. Màn "Chọn kho làm việc" chặn trước khi vào app** | Thêm một route và một guard. Mọi màn sau đó chắc chắn đã có kho. | **Chọn** (chủ dự án chọn 2026-11-30) |
| B. Bottom sheet hiện đè lên hub đầu tiên | Ít route hơn, nhưng sheet có thể bị vuốt tắt, nên từng màn vẫn phải xử lý trường hợp "chưa có kho" | Loại |
| C. Chỉ hỏi kho khi lần đầu mở màn cần kho | Không đúng ý "đăng nhập vào là chọn trước" | Loại |

## Thiết kế

1. **Lưu trữ:** dùng lại `defaultWarehouseByUser` trong `use-app-store`, vẫn lưu theo `userId` ở kv-store. Đổi nghĩa từ
   "kho mặc định" thành "kho làm việc". Không đổi schema, nên không cần migration.
   - Hook `useWorkingWarehouseId()` thay cho `useDefaultWarehouseId()`.
   - Giữ quy tắc cũ cho người phạm vi `WAREHOUSE`: kho đã lưu nằm ngoài danh sách được gán thì không hợp lệ.
2. **Guard:** trong `app/_layout.tsx`, nhóm `(app)` cần thêm điều kiện "đã có kho làm việc".
   - Đã đăng nhập mà chưa có kho thì vào route mới `select-warehouse`.
   - Có đúng một lựa chọn (gán một kho, hoặc danh sách kho đang hoạt động chỉ có một) thì tự chọn và bỏ qua màn.
3. **Màn `select-warehouse`** (loại Form):
   - Danh sách kho dạng thẻ (mã · tên), nhấn chọn thì vào hub.
   - Nguồn kho: kho được gán nếu phạm vi là `restricted`, ngược lại là `useWarehouseOptions` (kho đang hoạt động).
   - Có trạng thái đang tải, lỗi kèm nút thử lại, và trống ("Tài khoản chưa được gán kho"). Trạng thái trống có nút
     Đăng xuất để không bị kẹt.
4. **Header hub:** 4 hub (Nhập hàng, Kho, Thực hiện đơn, Tài khoản) có chip `MÃ-KHO ▾` ở bên phải tiêu đề, vùng chạm ≥ 44.
   Nhấn chip thì mở `SelectSheet` đổi kho. Đổi kho thì các query lọc theo kho tự chạy lại vì `warehouseId` nằm trong query key.
5. **Bỏ lọc kho ở các màn** (`PickingListScreen`, `CartonCheckQueueScreen`, `PutBackListScreen`, `CycleCountListScreen`,
   `MoveScreen`, `PutawayListScreen`, `WarehouseMapScreen`):
   - Bỏ chip/ô chọn kho, bỏ route param `warehouseId` dùng làm bộ lọc, dùng thẳng kho làm việc.
   - **Kho của chính bản ghi vẫn ưu tiên.** `task.warehouseId` ở `PutawayStateCard`, `?warehouseId=` của dòng ở
     `PutBackLineRoute`, `warehouseId` truyền vào `TripStartCard` là dữ liệu của bản ghi, không phải bộ lọc, nên giữ nguyên.
     Kho làm việc chỉ thay vai trò "fallback" trước đây.
6. **Tab Tài khoản:** `DefaultWarehouseSection` thành "Kho làm việc", dùng chung sheet đổi kho với chip header.
   Bỏ lựa chọn "Chưa đặt".
7. **Đăng xuất:** giữ kho của người đó để lần sau khỏi chọn lại, như hiện nay.
8. **Rule / docs:**
   - Cập nhật N9 trong `design-tokens.md` thành "Kho làm việc chọn một lần sau đăng nhập; các màn không lọc kho riêng".
     Lý do: nhân viên làm theo ca, cả ca ở một kho.
   - Ghi điểm lệch web vào `web-parity.md`.
   - Mỗi chỗ gate có `// Backend phải re-check (BR-SEC-002 WarehouseScope)`.
9. **Chuỗi:** thêm nhãn vào `src/constants/mobile/labels.ts` ("Chọn kho làm việc", "Đổi kho", trạng thái trống).
10. **Test bắt buộc:**
    - Guard: chưa có kho thì vào `select-warehouse`; một kho thì tự chọn; có kho rồi thì vào thẳng hub.
    - Chip header đổi kho làm đổi query key.
    - Mỗi màn bỏ lọc dùng đúng kho làm việc. Kho của bản ghi vẫn thắng.
    - Kho đã lưu bị ngừng hoạt động hoặc bị bỏ gán thì phải chọn lại.

## Để người làm tự quyết

- Bố cục chi tiết của màn chọn kho và chip header, theo `ui-style.md`.
- Tên file và cách tách component, trong giới hạn số dòng.
- Thứ tự sửa từng màn.
