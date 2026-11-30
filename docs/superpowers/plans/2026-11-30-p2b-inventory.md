# P2b — Tồn kho (module `inventory`): sổ kho, điều chỉnh, tổng quan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nhân viên kho tra tồn theo SKU / theo kho, xem sổ kho (lịch sử biến động), lập và theo dõi điều chỉnh tồn — đúng docs (module tồn kho / điều chỉnh) và web `origin/develop` (`features/inventory`: `InventoryOverview`, `MovementHistory`, `Adjustment*`). Spec §5.2 các hàng `warehouse/inventory*`.

**Architecture:** Feature `inventory`. Domain verbatim nếu không import thứ mobile thiếu (`schemas`, `stock-schemas`, `selectors`, `lifecycle`, `errors`, `types`, `transport`); `api` / `queries` / `mutations` adapted — bỏ `useAppStore.warehouseId` (web đặt vào khoá query một trường app không bao giờ ghi; mobile không có). Kiểm kê (cycle count) và cách ly (quarantine) không thuộc spec §5.2 → không port. Màn:

| Route                             | Loại      | Nội dung                                                                                                                                         |
| --------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `warehouse/inventory/movements`   | Danh sách | Lọc SKU, vị trí, loại biến động; thẻ thời điểm, loại, SKU/lô, từ → đến, SL, chứng từ, lý do                                                      |
| `warehouse/inventory/adjustments` | Danh sách | Lọc SKU, vị trí, trạng thái; thẻ mã, SKU, vị trí, ngày, chênh lệch có dấu, lý do, `StatusDot stock`; FAB "Tạo điều chỉnh" theo UPDATE            |
| `…/adjustments/[id]`              | Chi tiết  | Trường của phiếu; PENDING_APPROVAL: người yêu cầu "Rút yêu cầu", người khác có APPROVE "Duyệt và ghi sổ" / "Từ chối" (lý do ≤ 500)               |
| `…/adjustments/create`            | Form      | Vị trí, SKU (`ScanField`), lô, chênh lệch (stepper âm, ≠ 0), lý do (`SelectSheet`), giải thích; SCRAP/SAMPLE chỉ giảm, OTHER bắt buộc giải thích |
| `warehouse/inventory`             | Tra cứu   | `ScanField` "Mã SKU" (upper-case, gửi khi submit); tồn theo kho (thực tế / khả dụng / giữ chỗ / ATP) + giữ chỗ                                   |

## Global Constraints

Như P2a. Lọc danh sách ở route params (`useListParams`, cùng key với web); BR của điều chỉnh nằm ở zod verbatim của web — test port giữ nguyên case.

## Tasks

1. Port domain + data layer (+ test web adapted, test api mobile). Commit `feat(inventory): port the inventory domain and data layer from web`.
2. Sổ kho `movements` (test: skeleton, 2 loại rỗng, lỗi, cuộn thêm, lọc).
3. Điều chỉnh: danh sách, chi tiết (action-gating 3 bộ quyền, ConfirmSheet có lý do), form (validate BR, lỗi BE về trường).
4. Tổng quan tồn theo SKU.
5. Hoàn tất: validate, review độc lập, sửa, push, PR nối tiếp `feature/move`.
