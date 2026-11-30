# P1b — Phiếu hàng hoàn (module `return`, phần nhận hàng) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nhân viên kho lập phiếu hàng hoàn (từ chuyến hoàn về RTO hoặc yêu cầu trả hàng RMA), quét LPN từng thùng vào khu cách ly, xác nhận hoặc huỷ — đúng docs 03 §4.2 / BR-14 và web `origin/develop` (`features/return`, `/admin/receipts/returns`).

**Architecture:** Feature mobile mới `return` — **chỉ phần phiếu nhập hàng hoàn** của web (`receipt-api`, `receiving`, `scan-checks`, `scan-errors`, phần schema/lifecycle/errors nó cần). RMA, giữ hộ, hoàn tiền, ảnh hàng lẻ (upload thẳng) là việc của sale/quản lý trên web: **ngoài phạm vi**, màn ghi "thực hiện trên web" khi cần. Màn: Danh sách (tab Nháp / Tất cả như web) · Form lập phiếu · **Trạm** quét LPN (chi tiết phiếu nháp) · Chi tiết chỉ xem khi đã đóng.

**Spec:** `docs/superpowers/specs/2026-10-25-stockflow-mobile-backoffice-design.md` (§4.2 loại màn Trạm, §6 đồng bộ) · Plan trước: `2026-11-30-p1-receipt.md` (dùng lại `renderReceiptRoute`-kiểu helper, `useListScreenQuery`, `useHideTabBar`, `releaseOn`).

## Bối cảnh đã xác minh

- BE `ReturnReceiptController` (`/goods-receipts/returns`): `POST` (một nguồn: `returnRequestId` hoặc `shipmentId`, `quarantineLocationCode`, `note`), `GET`, `GET /{id}`, `POST /{id}/cartons` (`lpn`, `condition?`, `countedQuantity?`), `DELETE /{id}/cartons/{lpn}`, `POST|DELETE /{id}/loose-lines…`, `POST /{id}/confirmation`, `POST /{id}/cancellation` — quyền `goods-receipts:CREATE/READ/UPDATE`.
- `kho.bd1` có `procurement-goods-receipts:*`, `sales-rmas:READ`, `sales-rma-custody:CREATE/READ`, `fulfillment-shipments:READ`, `warehouse-locations:READ` → đủ quyền lập phiếu, quét, xác nhận.
- Web lấy nguồn: `useReceiptSourceReturns()` (RMA chờ hàng về) và `useReturnedShipments()` (`/fulfillment/shipments` trạng thái RETURNED); khu cách ly: `useWarehouseAreas` loại `QUARANTINE`.

## Global Constraints

Như plan P1 (một module = một PR, verbatim/adapted, giới hạn dòng, chuỗi từ constants, `StatusDot`, `// Backend phải re-check`, `ui-style.md`, TDD). Thêm:

- Feature mới `return` — chủ dự án đã chọn đưa hàng hoàn vào P1 (2026-11-30): thêm vào danh sách feature trong `CLAUDE.md` và `feature-architecture.md`.
- File verbatim của web dài hơn 200 dòng (`schemas.ts`, `lifecycle.ts`, `selectors.ts`) → override `max-lines` theo file trong `VERBATIM_OVERRIDES` (luật chỉ của mobile), không sửa file.
- Trạm quét: `ScanField` trên màn (không trong sheet), phản hồi `useScanFeedback`, chặn bấm 2 lần; kiểm tra phía client đúng `scan-checks.ts` của web (mã không thuộc phiếu → lỗi tại chỗ, không gửi).

## Review Focus

1. Quét một LPN không thuộc chuyến / RMA được tham chiếu → báo lỗi tại chỗ (BR-14), không gửi; LPN hợp lệ quét lại lần hai = cùng thùng, không nhân đôi.
2. Lỗi tạm thời khi quét (mạng, 5xx) → giữ mã để gửi lại, không mất mã.
3. Phiếu đã `Closed` / `Cancelled` → không còn ô quét, không nút thao tác.
4. Lập phiếu: chọn đúng **một** nguồn (RTO hoặc RMA) và một khu cách ly; đổi loại nguồn thì bỏ lựa chọn nguồn cũ.
5. Nhân viên không có `fulfillment-shipments:READ` → nguồn RTO hiện khoá kèm lý do, RMA vẫn chọn được.

---

### Task 1: Port phần domain phiếu hàng hoàn

- `pnpm sync:add` verbatim: `src/features/return/{schemas,input-schemas,types,receiving,scan-checks,scan-errors,errors,lifecycle,selectors}.ts` + mọi file web chúng import mà mobile chưa có (vd `src/constants/returns.ts` nếu thiếu, `src/lib/api/direct-upload.ts` — adapted nếu dùng `fetch`/`Blob` web).
- Test adapted (`vitest→jest`) của các file trên, giữ nguyên case. Override `max-lines` cho file verbatim > 200 dòng.
- Thêm `return` vào danh sách feature (`CLAUDE.md`, `feature-architecture.md`).
- Kiểm: `pnpm exec jest src/features/return`, coverage `schemas/lifecycle/selectors` ≥ 90/90, `sync:check` sạch. Commit `feat(receipt): port the return receipt domain from web`.

### Task 2: `receipt-api.ts` / `queries.ts` / `mutations.ts` (adapted, chỉ phần phiếu nhập)

- `listReturnReceipts` → `createInfiniteListQuery`; `getReturnReceipt`; mutations `create`, `scanCarton`, `removeCarton`, `confirm`, `cancel` với invalidate như web. Bỏ ảnh hàng lẻ (`beginLoosePhotoUpload`, `attachLoosePhoto`, `recordLooseLine`) khỏi barrel — ghi `note`.
- Test api (axios-mock-adapter): body tạo phiếu một nguồn, quét gửi `lpn` + `condition`, confirm/cancel đúng path.

### Task 3: Danh sách `inbound/returns` + mục hub

- Mục hub "Phiếu hàng hoàn" trong nhóm Nhập hàng (`nav-config`, quyền `goods-receipts:VIEW_PAGE`), route + nhãn trong `src/constants/mobile`.
- Màn: `Segmented` Nháp / Tất cả (param `tab`, như web), thẻ phiếu (số phiếu, `StatusDot`, nguồn RTO/RMA, khu cách ly, ngày), FAB "Lập phiếu" theo `goods-receipts:CREATE`.
- Test: skeleton · 2 loại rỗng · lỗi · cuộn thêm · FAB theo quyền.

### Task 4: Form lập phiếu `inbound/returns/create`

- Chọn loại nguồn (RTO / RMA), nguồn (SelectSheet có tìm), khu cách ly (`useWarehouseAreas` loại `QUARANTINE`), ghi chú; input schema web; lỗi BE trên form; thành công → trạm của phiếu mới.
- Test: Review Focus 4 và 5, validate, lỗi BE.

### Task 5: Trạm quét `inbound/returns/[id]`

- Đầu màn: tiến độ thùng đã quét / thùng của nguồn (`rmaReceiving`/`progressPercent`), trạng thái. Thẻ việc đang làm: `ScanField` + nút tình trạng thùng (nguyên / móp / ướt / đã mở như web) + `useScanFeedback`. Danh sách thùng đã quét (bỏ thùng: `removeCarton` qua `ConfirmSheet`). `BottomActionBar`: Xác nhận / Huỷ phiếu (ConfirmSheet, câu web). Phiếu đóng/huỷ → chỉ xem.
- Test: Review Focus 1–3, hàng đợi quét tuần tự, gửi lại sau lỗi tạm thời, chặn bấm 2 lần.

### Task 6: Hoàn tất

- `pnpm run validate` (dán output thật), review độc lập toàn nhánh, sửa Critical/Important bằng test đỏ trước, push, PR nối tiếp `feature/receipt`.
