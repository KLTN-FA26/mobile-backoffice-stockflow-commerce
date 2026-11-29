# P2c — Hồ sơ hàng tồn (module `inventory-item`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Tra hồ sơ hàng tồn theo SKU / mã vạch và sửa thông tin logistics (đơn vị tính, mã vạch, xoay kiện) — đúng web `origin/develop` (`features/inventory-item`, BE `InventoryItemController`) và kltn-docs 01 §3.

**Bối cảnh đã xác minh:** web đã bỏ chính sách tồn, điều kiện lưu kho và số đo của hồ sơ (docs 01 BR-03/BR-17, BE #396). Spec §5.2 còn tả "3 thẻ Logistics / Chính sách / Ngưỡng + 2 form" → theo docs/web: **một** thẻ Logistics + **một** form. Quyền `inventory-inventory-items:VIEW_PAGE/READ/UPDATE`.

**Architecture:** domain verbatim (`schemas`, `errors`, `lifecycle`, `selectors`, `types`, `api`, `lib/references/inventory-item-keys`); `queries` / `mutations` adapted nếu cần (danh sách cuộn). Màn: Danh sách `warehouse/inventory-items` (ô tìm SKU / mã vạch + camera, thẻ SKU · ĐVT · mã vạch) · Chi tiết `…/[id]` (thẻ Logistics, nút sửa khi UPDATE) · Form `…/[id]/logistics` (gửi `version`; `OPTIMISTIC_LOCK` → nạp lại + báo).

## Tasks

1. Port domain + test web adapted + test api mobile.
2. Danh sách (skeleton, 2 loại rỗng, lỗi, cuộn thêm, tìm theo `q`).
3. Chi tiết + form logistics (action-gating 3 bộ quyền, validate, 409 nạp lại, lỗi BE về trường).
4. Hoàn tất: validate, review, PR nối tiếp `feature/inventory`.
