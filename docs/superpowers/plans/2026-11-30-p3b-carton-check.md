# P3b — Kiểm thùng & dán nhãn giao hàng (module `fulfillment`, phần 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Nhân viên kho kiểm từng thùng đã lấy (quét LPN), dán nhãn giao hàng, loại thùng hư hỏng và hoàn tất thành lô giao — đúng docs 08 và web `origin/develop` (`CartonCheckQueue`, `CartonCheckStation`). Web đã thay màn "đóng gói" cũ bằng trạm này; spec §5.3 hàng `fulfillment/packing*` mô tả màn cũ → theo web/docs.

**Architecture:** Domain carton-check đã port ở P3a. Màn: Hàng chờ `fulfillment/packing` (kho mặc định, lọc trạng thái, thẻ: đơn, lấy xong, người lấy, người kiểm "Bạn"/tên, StatusDot pack, "đã kiểm / đã dán / tổng", treo đơn) · **Trạm** `fulfillment/packing/[id]` (thẻ trạng thái + thông báo; "Bắt đầu kiểm"; ô quét LPN hàng đợi như web — BE bất biến theo LPN nên quét lại là đủ, không cần gửi lại/bỏ qua; danh sách thùng + "Dán nhãn" / "Dán nhãn tất cả" / "Loại thùng" (sheet ghi chú); "Hoàn tất" (sheet: đủ / một phần + ghi chú; kết quả lô giao)).

**Ngoài phạm vi (D4):** in nhãn giao hàng / in lại nhãn / in lại LPN — ghi chú "In nhãn trên web".

## Tasks

1. Hàng chờ kiểm thùng (list tests).
2. Trạm kiểm thùng (quét hàng đợi, dán nhãn, loại thùng, hoàn tất, action-gating 3 bộ quyền, treo đơn).
3. Hoàn tất: validate, review, PR nối tiếp `feature/fulfillment-picking`.
