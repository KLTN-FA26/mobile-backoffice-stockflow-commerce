---
description: Năm loại màn (Hub, Danh sách, Chi tiết, Form, Trạm), BottomActionBar, bottom sheet, action-gating qua allowedActions + Can
paths:
  - "app/**"
  - "src/features/**/components/**"
  - "src/features/**/lifecycle.ts"
  - "src/components/mobile/**"
  - "src/constants/mobile/**"
---

# Màn hình back-office trên mobile

Nguồn: spec §2.2, §4.2, §3.3, §5. Style Mode A của web (token: `design-tokens.md`) với bố cục tinh chỉnh cho điện thoại. Mỗi màn dùng
**đúng** endpoint, mã quyền, lifecycle/`allowedActions`, thông báo lỗi và hằng số của web (§5) — ai có quyền thì thấy nút, không giới hạn
theo tên vai trò.

## Năm loại màn

| Loại          | Thay cho (web)                           | Cấu trúc                                                                                                                                                                                                          |
| ------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hub**       | Sidebar drill-down                       | Danh sách mục con của nhóm (icon 14–16, nhãn Việt, tooltip tiếng Anh dạng dòng phụ); ẩn theo quyền; mục ComingSoon gắn nhãn "Đang phát triển"                                                                     |
| **Danh sách** | Trang danh sách + DataTable              | Xem `list-screen.md`                                                                                                                                                                                              |
| **Chi tiết**  | Trang chi tiết (cột phải 320px)          | Header = mã bản ghi; thẻ tóm tắt (StatusDot + trường chính); các `Section` dạng card; dòng con dạng thẻ; **`BottomActionBar`** dính đáy; lý do khoá hiện ngay dưới nút                                            |
| **Form**      | Trang form / wizard / FormDialog         | Một cột; section card; control 48px; dòng động = thẻ, sửa trong sheet; lỗi server map về trường/thẻ; `BottomActionBar` Huỷ / Lưu; `KeyboardAvoidingView`                                                          |
| **Trạm**      | Picking detail, packing, load (xl 2 cột) | Thanh tiến độ + trạng thái ở đầu; **thẻ việc đang làm** (viền brand) chứa `ScanField` + phản hồi + stepper; danh sách dòng/kiện thu gọn bên dưới (segment); `BottomActionBar` hành động chính — xem `scanning.md` |

Trước khi dựng màn mới: chọn đúng 1 trong 5 loại rồi chạy checklist skill `mobile-screen`.

## Điều hướng (§2.2)

- **Thanh tab chỉ hiện ở màn gốc của tab** (Chức năng, Việc của tôi, Tài khoản — chủ dự án chốt 2026-12-06): màn nào được push lên stack của tab
  (danh sách, chi tiết, trạm, form) thì `FloatingTabBar` tự ẩn, để thanh không đè FAB / dòng cuối. Trạm và form vẫn gọi `useHideTabBar` như trước
  (`tabBarStyle: { display: "none", height: 0 }`, qua `useHideTabBar`) — thêm chỗ và tránh chuyển tab nhầm giữa ca. **`FloatingTabBar` tự vẽ và `return null` khi bị ẩn**,
  nên không còn `onLayout` nào báo chiều cao: nó phải tự gọi `onHeightChange(0)` khi ẩn (đã làm, có test), nếu không `BottomTabBarHeightContext` giữ chiều cao cũ > 0 và mọi màn ẩn thanh
  tưởng vẫn còn thanh bên dưới (lỗi MOB-SAFE-0303: nút điều hướng Android 15 che thanh hành động).
- **Chừa đáy (MOB-SAFE-0303):** một quy tắc, `useBottomClearance()` (`components/mobile/use-bottom-clearance.ts`) = `insets.bottom` khi không có thanh tab bên dưới, 0 khi có.
  `BottomActionBar` dùng nó; **mọi `ScrollView` của màn trạm/form ẩn thanh tab dùng `StationScroll`** (`components/mobile/StationScroll.tsx`) thay `ScrollView` của react-native —
  đệm cuối = 24 + chừa đáy, nên mục cuối không nằm dưới thanh điều hướng, kể cả màn không có thanh hành động. Class của nó chỉ có đệm ngang/đỉnh, không `pb-*`.
  Danh sách `FlashList` của trạm tự cộng `useBottomClearance()` vào `contentContainerStyle`.
- **Bàn phím (MOB-SAFE-0303):** gốc mọi màn có ô nhập là **`KeyboardScreen`** (`components/mobile/KeyboardScreen.tsx`), không dùng `KeyboardAvoidingView` trần. Với edge-to-edge (Expo 58) cửa sổ
  Android **không còn co** khi bàn phím mở (đã đo trên emulator: khung cửa sổ giữ nguyên, IME inset 883 px) nên `behavior={undefined}` để bàn phím che nửa dưới form; Android dùng `behavior="height"`,
  iOS `"padding"`. **Không truyền `className` vào nó**: class `flex-1` của NativeWind đè chiều cao mà `KeyboardAvoidingView` đặt lúc bàn phím mở và view không co (đã kiểm) — kích thước bằng `style`.
- 3 tab (chủ dự án MOB-TAB-0303): **Chức năng** (mặc định; `/home`) · **Việc của tôi** · Tài khoản. Chức năng là một màn: ba nhóm Nhập hàng · Kho · Thực hiện đơn là ba mục, một ô tìm chung;
  nhóm không còn mục nào thấy được thì không có mục đó, ba tab luôn có. Hai tab làm việc dùng chung mọi màn dưới gốc (thư mục `(functions,my-work)`, đường dẫn giữ nguyên): màn mở từ Việc của tôi
  phải đi qua `MOBILE_ROUTES.inMyWork(href)` để mở trong tab đó và nút Back quay về đó (`NAV_GROUPS` ở `src/components/mobile/nav-config.ts`
  giữ đúng item + mã quyền của `BackofficeShell.tsx` web; không đặt trong `src/constants/mobile` vì cần kiểu `PermissionCode` của `@/lib/auth`,
  mà `src/constants` không import gì trong `src/`).
- **Tab tài xế "Chuyến của tôi"** (P4, chủ dự án chốt 11/12/2026 q1): hiện **chỉ** khi có `driver-trips:VIEW_PAGE` (theo mã quyền, không theo tên vai trò —
  `useNavVisibility().tabs`). Người chỉ có quyền tài xế (không mục kho nào thấy được) chỉ thấy Chuyến của tôi + Tài khoản; hai tab làm việc ẩn (`hidden`),
  màn khởi động mở `/driver`. Người có quyền kho giữ nguyên các tab của mình. Chuyến xe của kho chỉ còn **xem** trên mobile (đặt xe / phân xe, in bộ, "Thử quét",
  bàn giao làm trên web — chủ dự án chốt 11/12/2026).
- Chưa biết quyền (đang tải / lỗi tải lần đầu) → giữ đủ tab (tab tài xế chờ tới khi biết quyền); màn Chức năng hiện skeleton hoặc `LoadErrorState kind="permissions"` + "Thử lại".
  Refetch nền lỗi (mỗi lần quay lại foreground) → giữ quyền đã biết, không đổi tab (R39); khi đang thử lại sau lỗi lần đầu, hub giữ `LoadErrorState` với nút
  "Thử lại" quay và khoá (không nháy sang skeleton).

## Overlay — sheet hay màn riêng

- Chọn / lọc / xác nhận / nhập lý do → **bottom sheet** (`Sheet` bọc `@gorhom/bottom-sheet`; `SelectSheet`, `FilterSheet`, `ConfirmSheet`).
- Form nhiều trường hoặc nhiều dòng → **màn riêng** (route). Không dùng dialog giữa màn (N5).

## `BottomActionBar` (N3)

- Dính đáy: **1 nút chính** + nút phụ/destructive; các hành động còn lại gom vào sheet "Thao tác khác".
- **Lý do khoá hiện inline** ngay dưới nút bị khoá (không có hover — N7), đúng câu chữ web.
- Trạng thái không còn thao tác → hiện câu tương ứng của web, không để thanh trống.
- Hành động phá huỷ hoặc cần lý do đi qua `ConfirmSheet` (`danger`, `requireReason`) với đúng câu chữ web.

## Action-gating — không rải `if/else` trong JSX

Trạng thái và quyền quyết định nút nào hiện, qua hai lớp:

1. `lifecycle.ts` — transition table chép từ bảng "Chuyển tiếp cho phép" trong docs. Terminal state phải `=== []`, không có nút mutating nào.
2. `allowedActions(status, …)` trả về action descriptor (kèm lý do khoá nếu có) → `BottomActionBar` / sheet "Thao tác khác" render.

Quyền dùng mã `resource:ACTION` qua `<Can>`, `useCan`, `usePermissionChecker` (`PermissionBoundary` viết lại cho RN). **Chưa biết quyền nào** (đang tải /
lỗi tải lần đầu) = không có quyền (ẩn nút, không nháy). **Đã có quyền trong cache thì refetch lỗi giữ quyền đã biết** (R55; 401 vì phiên hết hạn, mất mạng, 503): màn
đang mở và bản nháp của nó không bị unmount, nên đăng nhập lại tại chỗ (N8) không làm mất gì. Lỗi/từ chối chỉ áp khi chưa có dữ liệu quyền.

**UI-only** — mọi chỗ gate phải có comment, vì BE mới là nơi quyết định:

```tsx
// Backend phải re-check (BR-xx)
<Can permission={GOODS_RECEIPT_PERMISSIONS.update}>…</Can>
```

## Quy ước khác

- Không `Text`/`Pressable`/`Button`/`TextInput`/`TouchableOpacity`/`TouchableHighlight`/`TouchableWithoutFeedback` của `react-native` (và `Pressable`/`TouchableOpacity`/
  `TextInput` của `react-native-gesture-handler`) trong `features/**` và `app/**` — dùng `@/components/ui`. File route không import `@tanstack/react-query`, `axios`,
  `expo-secure-store`, `zustand` (ESLint bắt; `feature-architecture.md`).
- Chuỗi hiển thị mới của mobile (không có trong constants web) → `src/constants/mobile/**`, không gõ trong component (G18).
- Giữ đúng hành vi web ở các điểm lệch đã ghi (G1–G18 trong `web-parity.md`), kể cả khi trông như lỗi.
- Thông tin web chỉ hiện khi hover → hiện inline hoặc nhấn giữ (N7): lý do khoá nút, UUID đầy đủ, nhãn gốc tiếng Anh của trạng thái.

## Ngoài phạm vi — không port, không bịa

- Tab chỉ gồm Nhập hàng, Kho, Thực hiện đơn (+ Tài khoản). Không Load plan, Loại xe, Dashboard, Mua hàng, Master data, Platform (§1.3).
- Nút dẫn sang load plan (Lập kế hoạch xe, Ước tính xe) **ẩn** và thay bằng ghi chú "… thực hiện trên web" (D3); chuyến xe FTL vẫn thao tác đủ.
- In ấn: chỉ **xem trên màn hình**, ghi chú "In … trên web" (D4).
- Màn web đang "Đang phát triển" (Gợi ý vị trí) → màn `ComingSoon`, không bịa nghiệp vụ (D2). Cất hàng (P1c) và Kho map (P2d, chỉ xem 2D) web đã làm
  xong nên đã port (quyết định chủ dự án 2026-11-30).
- **"Xem trên bản đồ" (chỉ mobile, chủ dự án chốt 2026-11-30):** điểm dừng của chuyến cất hàng và dòng lấy hàng có nút mở bản đồ kho dạng modal
  (`/place-map?warehouseId&focus`, `MapLinkButton`, ẩn khi thiếu `warehouse-locations:READ`): kệ / khu vực chứa mã đó được tô, thẻ "Vị trí cần tới" mở
  kệ với ô đã mở sẵn. Web chưa có; chỉ đọc, không đổi nghiệp vụ.
- **Lộ trình chuyến cất trên bản đồ** (parity web `WarehouseRouteMap` + `RouteOverlay`, chủ dự án chốt 2026-11-30): chuyến `IN_PROGRESS` có nút "Xem lộ trình trên
  bản đồ" ở đầu → modal `/trip-map?tripId` (`TripRouteMapScreen`). `app/(app)/trip-map.tsx` ghép hai feature như `TripRoutePages` của web: putaway tính
  `tripRoutePath`, warehouse-map vẽ (`route-line.ts` adapted). Ẩn khi thiếu `warehouse-locations:READ`.

## Thanh nút đáy khi đang gõ

`BottomActionBar` **ẩn khi đang gõ** (chủ dự án chốt 2026-11-30, `useIsTyping`): bàn phím đang mở trên điện thoại, hoặc một ô chữ đang focus trên
web; gõ xong thì hiện lại. Hành động chính của trạm phải gửi được bằng Enter / quét, không phụ thuộc nút đáy lúc đang gõ.
