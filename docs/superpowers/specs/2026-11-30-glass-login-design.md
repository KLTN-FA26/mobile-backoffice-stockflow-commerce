# Màn đăng nhập kiểu kính (glass)

Ngày: 2026-11-30 · Trạng thái: đã duyệt (2026-11-30) · Thay đổi nhỏ

## Vì sao làm
Chủ dự án muốn màn Đăng nhập mobile trông giống trang đăng nhập kính của web (`LoginShell` + `DotBackdrop`
trên `origin/develop` của FE), và dùng chung logo StockFlow của web.

## Các cách đã cân nhắc
| Cách | Trade-off | Kết luận |
| --- | --- | --- |
| **A. Blur thật bằng `expo-blur`** | Thêm 1 dependency (có trong Expo Go). Đốm màu nhoè và khung kính giống web | **Chọn** (chủ dự án) |
| B. Không thêm thư viện | Đốm màu viền cứng, khung chỉ là nền trắng hơi trong; kém giống web | Loại |

## Thiết kế
- **Logo:** chép `public/logo.png` của FE (1254×1254) sang `assets/brand/logo.png`. Hiển thị cao 56 trong khung, cạnh tên
  "StockFlow Backoffice". Ảnh có màu riêng của thương hiệu, nằm ngoài `src/` nên không vướng luật cấm mã màu (giống ngoại lệ bên web).
  Icon app và splash **giữ nguyên** (chủ dự án chưa yêu cầu đổi).
- **Nền (`GlassBackdrop`, components/mobile):**
  - Lưới chấm 2px cách 22px màu `border-strong` (`react-native-svg` pattern).
  - 3 đốm tròn phẳng: `accent-blue` 35%, `dot-positive` 30%, `dot-warning` 20%. Vị trí lấy theo web.
  - Một `BlurView` phủ toàn màn để đốm nhoè. Không dùng gradient.
- **Khung kính:** `BlurView` intensity vừa phải, nền `bg-surface` khoảng 55% (đặc hơn web 35% một chút để chữ trên mobile đủ
  tương phản 4.5:1), viền `bg-surface` 70%, bo `xl` 24, bóng `SHADOW_SM`. Bên trong:
  - logo + tên app;
  - tiêu đề "Đăng nhập";
  - `LoginForm` giữ nguyên;
  - dòng cuối có khiên xanh, "Chỉ dành cho người dùng được cấp quyền.", và "© năm".
- **Bỏ** khối xanh `bg-brand` cũ. Không làm nút "Về trang chủ" và nút đổi theme như web (mobile không có trang chủ, chỉ có theme sáng).
- **Rule:** `ui-style.md` thêm mục ngoại lệ "Màn đăng nhập kính": màn ngoài shell, được dùng nền chấm + đốm blur + khung kính có viền.
  Màn làm việc vẫn theo luật cũ.
- **Chuỗi:** thêm `MOBILE_LABELS.login.footerNotice`.
- **Test:**
  - màn đăng nhập hiện logo (có `accessibilityLabel`), tiêu đề, câu cuối khung;
  - form vẫn đăng nhập được (test cũ);
  - nền có `accessibilityElementsHidden`.

## Để người làm tự quyết
Độ mạnh blur, kích thước và vị trí đốm trên màn 360–430px, bố cục khi bàn phím mở.
