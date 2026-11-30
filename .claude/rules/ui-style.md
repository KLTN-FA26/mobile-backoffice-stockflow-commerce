---
description: Ngôn ngữ hình ảnh của app (chủ dự án chốt 2026-11-30) — header sáng, thẻ bo lớn không viền, một khối xanh làm điểm nhấn, chip icon tròn, ô thống kê, CTA dạng viên
paths:
  - "src/**/*.tsx"
  - "app/**/*.tsx"
  - "src/lib/tokens.ts"
  - "tailwind.config.js"
---

# Phong cách giao diện

Tham chiếu: shot "Warehouse Management App Design" của Kody Technolab trên Dribbble (shots/18255790). Chủ dự án chốt dùng
làm hướng hình ảnh ngày 2026-11-30, thay cho kiểu "toàn trắng, viền xám, bo 8" của web. **Token và lệnh cấm vẫn theo
`design-tokens.md`**; file này nói cách **dùng** chúng cho đẹp. Nghiệp vụ, câu chữ, quyền vẫn đồng bộ web: chỉ đổi hình, không đổi hành vi.

## 1. Nguyên tắc

1. **Nền chấm + kính** (chủ dự án chốt 2026-11-30): **mỗi màn** của vùng đã đăng nhập có nền **đặc** riêng — `ScreenBackdrop` (ảnh `assets/brand/backdrop.png`: chấm + đốm màu đã làm nhoè sẵn, tạo bằng `scripts/make-backdrop.py` từ token; đổi token thì chạy lại) gắn qua `screenLayout={screenOnBackdrop}` của mọi `Stack`. Nền đặc để màn mở sau che kín màn dưới (không đè nhau); dùng ảnh nên không có blur sống. Scene của tab và stack giữ nền **đặc** (`bg-base`) để tab/màn khác không lộ ra hay nhận chạm; chỉ gốc màn, header, thanh tab trong suốt để thấy ảnh nền của chính màn đó. Chấm nhỏ 1,5pt, nhạt (60%). Nội dung trên thẻ **kính mờ** (`CARD_CLASS` = `GLASS_CARD_CLASS`). `GlassBackdrop` (blur thật) chỉ còn ở màn kính ngoài app (đăng nhập, chọn kho).
2. **Thẻ chỉ có viền kính.** Tách lớp bằng bo góc lớn + bóng mềm `SHADOW_SM` + viền sáng của kính; không viền xám `border-default` cho thẻ. Viền xám chỉ cho ô nhập và chip.
3. **Một điểm nhấn xanh mỗi màn.** Tối đa **một** khối nền `brand` đặc trên một màn: thẻ tóm tắt ở chi tiết, ô số liệu chính ở hub, nút chính ở form.
   Phần còn lại trắng / xám. Hai khối xanh cạnh nhau là lỗi.
4. **Icon luôn nằm trong chip tròn** có nền nhạt cùng màu (chip 40, icon 18). Không icon trơn đứng một mình trong nội dung (trừ chevron, nút header).
5. **Chữ đậm cho số, nhạt cho nhãn.** Nhãn nhỏ `ink-tertiary`, giá trị `ink-primary` đậm; số lớn dùng Inter Tight bold, `tabular-nums`.
6. **Không trang trí thừa**: không gradient, không hồng (lệnh cấm cũ), không minh hoạ chèn vào màn làm việc, không bóng đậm, không viền + bóng cùng lúc.

### Ngoại lệ: màn đăng nhập và màn chọn kho kiểu kính (chủ dự án chốt 2026-11-30)

Màn Đăng nhập và màn Chọn kho làm việc nằm ngoài khu làm việc, nên dùng chung `GlassScreen`, giống trang đăng nhập kính của web (`LoginShell` + `DotBackdrop`):

- nền chấm và 3 đốm màu nhoè (`GlassBackdrop`, blur bằng `expo-blur`, không gradient);
- form trên khung kính `bg-surface` khoảng 60%, có viền sáng, bo `xl`;
- logo thương hiệu của web (`assets/brand/logo.png`), dòng khiên "Chỉ dành cho người dùng được cấp quyền." và "© năm".

Mục 1.1–1.3 (một khối xanh, thẻ không viền) không áp cho màn này. Mọi màn làm việc vẫn theo luật trên.

## 2. Bo góc (thay thang cũ)

| Token `RADIUS` | px   | Dùng cho                                                |
| -------------- | ---- | ------------------------------------------------------- |
| `sm`           | 8    | badge, chip lọc, ô nhỏ trong thẻ                        |
| `md`           | 12   | ô nhập, nút thường, ô chọn                              |
| `lg`           | 16   | **thẻ** (`Card`, `RecordCard`), ô thống kê, thẻ hub     |
| `xl`           | 24   | bottom sheet (mép trên), khối điểm nhấn xanh            |
| `full`         | 9999 | **nút chính dạng viên**, chip icon, avatar, chỉ báo tab |

## 3. Thành phần

| Thành phần             | Quy định                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Header**             | Nền trong suốt trên `bg-base` (không dải màu). Hub: tiêu đề trái 24 bold. Màn con: nút quay lại tròn 40 (nền `bg-surface`, bóng nhẹ) · tiêu đề 17 semibold giữa · nút phải tròn 40                                                                                                                                                                                                                                                                                                                                                              |
| **Header hub**         | `HubHero` (chủ dự án chốt 2026-11-30): khối `accent` (xanh tươi) đặc bo `xl` mép dưới — **là khối xanh duy nhất của màn** — "Xin chào," + tên người dùng, chip kho bên phải, tên tab 28 bold; ô tìm chức năng (`SearchField`) đè lên mép dưới khối (lề âm 26), lọc mục theo tên không dấu                                                                                                                                                                                                                                                       |
| **Thẻ hub**            | **Ô icon vuông màu, 4 cột** (chủ dự án chốt 2026-11-30, ảnh mẫu thứ hai, `HubTile`): không thẻ; ô vuông 60 bo `lg` nền đặc theo vòng màu **tươi** `dot-info`, `dot-positive`, `dot-warning`, `dot-special`, `accent`, `dot-danger` (chủ dự án chốt: màu tươi hơn — ngoại lệ cho luật "`dot-*` chỉ cho chấm/icon"; không hồng, không gradient), icon trắng 26; tên 12 semibold căn giữa, khung 2 dòng để các ô thẳng hàng; mục đang phát triển ô xám `bg-muted`, không nhãn (chỉ trong `accessibilityHint`). Trên lưới: tiêu đề nhóm "Chức năng" |
| **Ô thống kê**         | Lưới 2 cột, thẻ `lg`, padding 16: chip icon · nhãn 13 `ink-tertiary` · số 22 bold · (tuỳ chọn) xu hướng 12 `positive`/`danger` kèm mũi tên                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Thẻ bản ghi**        | `RecordCard` = thẻ `lg` không viền: mã mono semibold + `StatusDot`; dòng đối tượng 13 `ink-secondary`; dòng ngày / SL 13 `ink-tertiary`. Khoảng cách giữa thẻ 12                                                                                                                                                                                                                                                                                                                                                                                |
| **Thẻ tóm tắt**        | Ở màn Chi tiết, khối điểm nhấn nền `brand`, bo `xl`, **ba tầng** (chủ dự án chốt 2026-11-30): loại + `StatusDot` trên chip trắng; mã chính mono + đối tác, con số chính lớn bên phải (vd "27 thùng"); vạch mảnh rồi các cặp nhãn 12 / giá trị 13 medium nhạt hơn. Không in đậm mọi dòng như nhau                                                                                                                                                                                                                                                |
| **Thanh quét**         | `ScanField` (chủ dự án chốt 2026-11-30): thanh trắng cao 56, không viền khi nghỉ, `SHADOW_SM`, bo `lg`, chip quét tròn bên trái, nút camera vuông nền `brand` **nằm trong thanh**; quét khớp → viền `positive` + dấu ✓. Trong một bước đánh số thì `labelHidden`                                                                                                                                                                                                                                                                                |
| **Bước quét**          | Trình tự quét thật (vd LPN → ô kệ) dùng `ScanStep`: số trong tròn `brand`, xong thì tròn `positive` có ✓ và mã vừa lấy. Không đánh số cho thứ không phải trình tự. Không hiện dòng "—" cho giá trị chưa có                                                                                                                                                                                                                                                                                                                                      |
| **Thẻ hàng ở trạm**    | Thông tin cần đối chiếu đứng **trước** ô quét (vd `PutawayCartonHero`): mã lớn, hàng · lô, số lượng, đường đi "Đang ở → Gợi ý số 1". Danh sách mã dài (LPN) nói tiền tố chung một lần, hiện 6 rồi "Xem thêm N"                                                                                                                                                                                                                                                                                                                                  |
| **Dòng cài đặt**       | Tab Tài khoản kiểu Settings (chủ dự án chốt 2026-11-30, `SettingsRow` / `SettingsSection`): nhóm có tiêu đề 15 semibold; **mỗi dòng một thẻ riêng** `lg` + `SHADOW_SM`, chip icon tròn 40 nền `bg-muted`, tiêu đề 15 semibold, dòng phụ 13 `ink-tertiary`, bên phải công tắc hoặc chevron. Nhóm không có gì để hiện thì ẩn cả nhóm                                                                                                                                                                                                              |
| **Thương hiệu**        | `BrandMark`: logo `assets/brand/logo.png` + tên **StockFlowCommerce** (`MOBILE_LABELS.appName`) — trên header hub (logo trong ô trắng) và các màn kính. Tên app cài máy / slug / bundle giữ nguyên                                                                                                                                                                                                                                                                                                                                              |
| **Thẻ người dùng**     | Tab Tài khoản: avatar tròn `brand` chữ cái đầu, tên `title`, tên đăng nhập + email nhạt, vai trò là chip `brand/10` tên tiếng Việt (`ROLE_CODE_LABELS`), không hiện mã vai trò                                                                                                                                                                                                                                                                                                                                                                  |
| **Dòng thông tin**     | `InfoRow` có chip icon tròn bên trái (tuỳ chọn) · nhãn 13 `ink-tertiary` trên · giá trị 15 `ink-primary` dưới                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Cập nhật / sự kiện** | Danh sách trong thẻ trắng: chip tròn theo tone (`danger`/`positive`/`info` nền 12%) · tiêu đề 15 semibold · dòng phụ 13 `ink-tertiary`                                                                                                                                                                                                                                                                                                                                                                                                          |
| **Nút chính**          | Dạng viên `full`, cao 52, nền `brand`, chữ trắng semibold; tuỳ chọn chip tròn trắng 20% bên phải chứa mũi tên. Nút phụ: viên, nền `bg-surface`, chữ `brand`                                                                                                                                                                                                                                                                                                                                                                                     |
| **Thanh tab**          | **Thanh nổi dạng viên** (chủ dự án chốt 2026-11-30, `FloatingTabBar`): viên trắng `full` + `SHADOW_SM` nằm trên nền `bg-base`, lề 16, mục cao 52. Tab mở: viên `brand` có icon + tên trắng; tab khác chỉ icon `ink-tertiary` (vẫn có `accessibilityLabel`, `accessibilityState.selected`). Ẩn theo `useHideTabBar`, tự báo chiều cao cho `BottomActionBar`                                                                                                                                                                                      |
| **Ô nhập**             | Nền `bg-surface`, viền `border-default` 1px, bo `md`, cao 48–52; focus: viền `brand` 1.5px. **Ô tìm đầu danh sách** (`SearchField`, chủ dự án chốt 2026-11-30): không viền, bóng `SHADOW_SM`, bo `lg`, cao 52, kính lúp `ink-primary`; nút lọc cạnh nó vuông 52 nền `brand` icon trắng                                                                                                                                                                                                                                                          |
| **Bottom sheet**       | Bo `xl` mép trên, tay nắm 4×36 `border-strong`, padding 20                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Màn trống / lỗi**    | Chip icon tròn 64 nền `brand`/10% · tiêu đề 17 semibold · mô tả 15 `ink-secondary` · nút viên                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## 4. Màu khu (`zone-*`)

Giữ một màu cho mỗi tab (Nhập hàng xanh ngọc, Kho xanh dương, Thực hiện đơn cam, Tài khoản xám xanh), nhưng **chỉ** ở chip icon của hub và
chip icon trong màn của khu đó. Không dùng làm vạch header nữa. Tab đang mở dùng `brand` (đồng nhất), không đổi màu theo khu.

## 5. Khoảng cách

Lề màn 16 · padding thẻ 16 · khoảng giữa thẻ 12 · khoảng trước tiêu đề section 24, sau 8 · tiêu đề section 15 semibold `ink-primary`
(không viết hoa toàn bộ, không nhãn nhỏ phía trên tiêu đề).

## 6. Kiểm khi review (`design-reviewer`, `/design-check`)

- Thẻ có viền → lỗi (trừ ô nhập, chip).
- Hơn một khối `brand` đặc trên một màn → lỗi.
- Icon nội dung không nằm trong chip tròn → lỗi.
- Bo thẻ khác `lg`, bo nút chính khác `full` → lỗi.
- Dải màu ở header → lỗi.
- Vẫn áp mọi lệnh cấm và quy tắc của `design-tokens.md`, `shared-components.md` (StatusDot, vùng chạm ≥ 44, `maxFontSizeMultiplier`).
- Primitive `components/ui` đã khoá trên `main`: đổi hình qua token (`RADIUS`, màu) hoặc bọc ở `shared/` — không sửa file khoá.
