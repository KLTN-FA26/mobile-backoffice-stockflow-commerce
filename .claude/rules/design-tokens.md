---
description: Token màu/radius/spacing/font/motion của mobile (nguồn duy nhất src/lib/tokens.ts), lệnh cấm, dark mode, nâng cấp N1–N10 so với web
paths:
  - "app/**/*.tsx"
  - "src/**/*.tsx"
  - "src/lib/tokens.ts"
  - "tailwind.config.js"
  - "global.css"
---

# Design tokens

Nguồn: spec §4.1, §4.3 (Mode A — Ink + Blue, style Vercel của web, tinh chỉnh cho mobile). Mobile **chỉ có một theme** — không có
Mode B / storefront.

## Một nguồn duy nhất

Token khai báo **một lần** trong `src/lib/tokens.ts` (hex, light + dark). `ThemeProvider` áp token thành biến CSS bằng `vars()` của
NativeWind; `tailwind.config.js` map mỗi token → `rgb(var(--token) / <alpha-value>)`; `global.css` chỉ chứa các directive `@tailwind`.
Component dùng class/biến token, đổi scheme **không** bằng cách rẽ nhánh màu trong component. Icon/StatusBar cần hex → `useThemeColors()`.

Bảng màu của Tailwind là `theme.colors` (không phải `theme.extend.colors`): **chỉ** các token cộng `transparent` và `current`. Class của bảng màu mặc định
(`bg-white`, `text-black`, `bg-red-500`, `border-gray-200`…) **không sinh ra gì** — dùng token. `border` trần lấy màu `border-default`.
`tailwind.config.js` và `app.config.ts` đều đọc `src/lib/tokens.ts` bằng jiti (Node thường không require được file `.ts` có alias), nên `tokens.ts` chỉ được import type.
Có ca kiểm ở `scripts/__tests__/tailwind-config.test.mjs`.

## Cấm tuyệt đối

`pnpm run lint` chạy `scripts/check-style-bans.mjs` trên `app/` + `src/` và fail khi gặp:

- **Hex trần** ngoài `src/lib/tokens.ts`. Chỉ các file `verbatim` của `port-manifest.json` nằm trong `src/constants/` được miễn (không sửa được); mọi file khác
  trong `src/constants/` — kể cả `src/constants/mobile/**` — bị kiểm như file thường.
- **Gradient** (`gradient`, `bg-linear-*`, `expo-linear-gradient`…) — nền dùng màu phẳng từ token.
- **Hồng / magenta / fuchsia** ở bất kỳ đâu.
- **Import `@/lib/mock-data`.**

Các điều dưới đây **lint không bắt** — `/design-check` và `design-reviewer` kiểm bằng grep/đọc code:

- Không trộn caramel (Mode B) vào app; `brand` (CTA) là xanh nước biển, `accent` cho info/progress/link phụ; `zone-*` chỉ ở chip icon của hub.
- Không rẽ nhánh màu theo scheme trong component (mục "Một nguồn duy nhất"); không tự tô màu trạng thái (dùng `StatusDot`).

## Màu (light / dark)

| Nhóm           | Token                                                                                                                                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nền            | `bg.base` `#EEF3F8`/`#0A1422` · `bg.surface` `#FFFFFF`/`#111E2E` · `bg.subtle` `#F5F8FB`/`#172638` · `bg.muted` `#E6ECF3`/`#1F3045`                                                                                        |
| Viền           | `border.default` `#D5DEE8`/`#243548` · `border.strong` `#B9C6D4`/`#33475E`                                                                                                                                                 |
| Chữ            | `ink.primary` `#0F1B2A`/`#EEF3F8` · `ink.secondary` `#4A5A6E`/`#A3B3C6` · `ink.tertiary` `#7A8899`/`#6F8196` · `ink.inverse` `#FFFFFF`/`#0F1B2A`                                                                           |
| Brand / accent | `brand` (CTA, xanh nước biển) `#0B6BCB`/`#4BA3F5` · `accent.blue` `#1E88E5`/`#4EA6F0`                                                                                                                                      |
| Header         | `header-bg` `#0B2A4A`/`#12304F` · `header-ink` `#FFFFFF`/`#F4F7FB` · `header-ink-secondary` `#A9C1DA`/`#9DB4CC` — navy dự phòng; header hiện sáng (`ui-style.md`)                                                          |
| Khu (tab)      | `zone-inbound` `#0F8C7E`/`#2EC4B0` · `zone-warehouse` `#0B6BCB`/`#4BA3F5` · `zone-fulfillment` `#C46A00`/`#F0A040` · `zone-account` `#5B6B82`/`#94A3B8`                                                                    |
| Chỉ mobile     | `thumb` `#FFFFFF`/`#A3B3C6` — núm `Switch` (Android: núm tràn ra ngoài track, nằm trên nền thẻ; `bg-surface` biến mất trên thẻ tối). Hai giá trị lấy lại từ bảng                                                           |
| Semantic       | positive `#1F9D55` · info `#2B7FC4` · warning `#D98207` · danger `#D23B3B` · neutral `#6B6E68` · muted `#9A9C95` · special `#7C5CBF` — **không đổi giữa hai theme**                                                        |
| Chấm / icon    | `dot-positive` `#12A594` · `dot-info` `#0090FF` · `dot-warning` `#F76B15` · `dot-danger` `#E5484D` · `dot-special` `#8E4EC6` — **chỉ** cho chấm, icon công cụ và nền ô icon của hub (`HubTile`, chủ dự án chốt 2026-11-30) |

- **Bảng màu "Harbor" (chủ dự án chốt 2026-11-30, spec §4.1):** thay nền gần như toàn trắng của web bằng nền xanh sương, CTA xanh nước biển.
  Mỗi khu (tab) một màu `zone-*`, map ở `src/components/mobile/zone.ts`, **chỉ** cho chip icon ở hub (`ui-style.md` §4); tab đang mở dùng `brand`.
  `zone-*` không làm chữ (≥ 3:1 cho icon); màu không bao giờ là tín hiệu duy nhất — tên khu luôn có trên header và tab.
- Màu `dot-*` tươi hơn semantic gốc → **không** dùng làm chữ (không đủ 4.5:1). `neutral`/`muted` dùng nguyên màu gốc.
- Trạng thái chỉ hiển thị qua `<StatusDot domain status>` — không tự tô màu. Khi một trạng thái hợp nhiều tone, ưu tiên
  `special > danger > positive > warning > info > muted > neutral` (đã nằm trong `status-map`; xem skill `status-badge`).
- Tương phản: chữ ≥ 4.5:1, UI ≥ 3:1 (§8.5).

## Hình khối, chữ, chuyển động

| Hạng mục | Giá trị                                                                                                                                                                                                                             |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Radius   | `sm` 8 · `md` 12 (ô nhập, nút) · `lg` 16 (thẻ) · `xl` 24 (sheet, khối nhấn) · `full` (nút chính, chip icon) — cách dùng: `ui-style.md`                                                                                              |
| Bóng     | `SHADOW_SM`: bóng mềm ánh navy (bán kính 16, lệch 4, `elevation: 3`) thay viền thẻ — chỉ cho khối dạng card (`ui-style.md`)                                                                                                         |
| Spacing  | thang 4px: 2/4/8/12/16/24/32/48; lề màn 16                                                                                                                                                                                          |
| Control  | cao 44–52px (Button `sm` 40 · `md` 44 · `lg` 52; control thấp hơn 44 phải bù `hitSlop`); vùng chạm ≥ 44pt                                                                                                                           |
| Font     | Inter (UI) · Inter Tight (số lớn) · JetBrains Mono (mã, số cần canh cột) qua `@expo-google-fonts/*`; số dùng `fontVariant: ["tabular-nums"]`                                                                                        |
| Cỡ chữ   | body 15 · meta 13 · nhỏ nhất 12 · tiêu đề header 17 · số lớn 22–24; `maxFontSizeMultiplier` ≈ 1.3 cho chữ trong thẻ                                                                                                                 |
| Motion   | 120–180ms (`MOTION_MS` ở `src/lib/tokens.ts`: `fast` 120 · `standard` 180), `react-native-reanimated`, tôn trọng Reduce Motion; tránh hiệu ứng trang trí                                                                            |
| Theme    | **chỉ làm theme sáng** (chủ dự án chốt 2026-11-30): màn mới chỉ thiết kế, kiểm và review trên theme sáng; token dark còn trong `tokens.ts` nhưng không dùng: `ThemeProvider` ép sáng, tab Tài khoản không có mục Giao diện (PR #27) |
| A11y     | `accessibilityLabel` cho mọi icon-button, `accessibilityRole` đúng; mã/SKU/số lượng/tiền dùng mono hoặc tabular-nums, canh phải trong thẻ                                                                                           |

Không all-caps cho nhãn thường. Icon: `lucide-react-native` (14–16 ở mục hub).

## Nâng cấp so với web — mọi nâng cấp mới phải có lý do (§1.1)

| #   | Nâng cấp                                                                                     | Lý do                                                                                                  |
| --- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| N1  | Header hiển thị tiêu đề / mã bản ghi                                                         | Web giấu title vì breadcrumb là tiêu đề; mobile không có breadcrumb                                    |
| N2  | Bảng → thẻ + cuộn vô hạn; bỏ chọn cột & page size                                            | 6–11 cột không đọc được ở 360px; vẫn giữ caption "Hiển thị x / tổng"                                   |
| N3  | Hành động dính đáy (`BottomActionBar`)                                                       | Đáy màn là vùng ngón cái, luôn thấy                                                                    |
| N4  | Control 44–52px, ô nhập bo 8px                                                               | Chuẩn chạm ≥ 44pt (iOS) / 48dp (Material); bo 4px lệch với control cao                                 |
| N5  | Bottom sheet thay Popover/Select/Dialog                                                      | Thao tác một tay; dialog 520px không vừa màn                                                           |
| N6  | `QuantityStepper` −/＋ cạnh ô số                                                             | Đeo găng khó gõ bàn phím số                                                                            |
| N7  | Thông tin chỉ có khi hover → hiện inline / nhấn giữ                                          | Mobile không có hover: lý do khoá nút, UUID đầy đủ, nhãn gốc tiếng Anh của trạng thái                  |
| N8  | Banner sắp hết phiên + đăng nhập lại tại chỗ                                                 | Token 8h không refresh được, nhân viên làm theo ca                                                     |
| N9  | Kho làm việc: chọn một lần sau đăng nhập, đổi ở chip header hub; các màn không lọc kho riêng | Nhân viên làm theo ca, cả ca ở một kho; chọn lại kho trên từng màn rườm rà (chủ dự án chốt 2026-11-30) |
| N10 | Haptics + pull-to-refresh                                                                    | Phản hồi khi không nhìn màn; thói quen làm mới trên mobile                                             |

Thay đổi style vượt các mục trên mà không có lý do ghi được = lỗi `design-reviewer`.
