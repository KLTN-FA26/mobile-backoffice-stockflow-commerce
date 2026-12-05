---
description: Quét mã — ScanField, màn scanner (một lần / liên tục), phản hồi, hàng đợi quét giữ đúng logic web
paths:
  - "src/components/mobile/scan/**"
  - "src/lib/platform/feedback-effects.ts"
  - "src/hooks/use-scan-feedback.ts"
  - "src/hooks/use-transient-feedback.ts"
  - "app/(app)/scanner.tsx"
  - "src/features/**/components/**"
---

# Quét mã

Nguồn: spec §3.4 (D1: Android + iOS, quét bằng **camera**, luôn cho gõ tay).

## `ScanField` — mọi chỗ nhập mã

`components/mobile/scan/ScanField`: ô nhập (gõ tay, Enter để gửi, Esc/✕ xoá) + nút camera. Mono, `autoCapitalize="characters"`, `autoCorrect={false}`,
cao 52px. Dùng cho **mọi** chỗ nhập mã: vị trí, SKU/barcode, mã kiện, mã khu QC, LPN. Không tự dựng `TextInput` mã riêng.

- Enter → `trim()` → `normalize?` → rỗng thì bỏ qua → `onSubmit(code)` + xoá ô; bàn phím và focus giữ nguyên cho mã kế tiếp. Nút ✕ (nhãn "Xoá mã")
  hiện khi ô có chữ; Esc chỉ có ở bàn phím cứng.
- `pending` **chỉ** hiện vòng quay ("Đang xử lý…"): Enter vẫn gửi (và xoá ô), nút camera vẫn dùng được — như `ScanInput` web (chỉ truyền
  `disabled` cho `useScanInput`): máy quét gõ liên tục, mã tới lúc đang xử lý được gửi chứ không dính vào mã sau; hàng đợi/chống trùng là việc của trạm (R44).
- `disabled`: khoá ô (`editable={false}`), Enter và nút camera không làm gì, và mã từ camera đang mở cũng **bị bỏ** — ô khoá thì không nhận mã nào (R47).
  **Không bao giờ tự lấy focus** (chủ dự án chốt 2026-11-30): không `autoFocus` khi mở màn, không lấy lại khi hết khoá, không nhảy sang ô kế
  (LPN → ô kệ) sau khi quét. Bàn phím chỉ mở khi người dùng chạm ô — máy quét cầm tay cũng phải chạm ô trước. Lệch web có chủ đích.
- `maxLength` và `hint` như `ScanInput` web: `hint` hiện dưới ô (chữ phụ) khi chưa có kết quả quét; có kết quả thì kết quả thế chỗ.
- Mã từ camera đi cùng đường `trim` → `normalize` → `onSubmit`.
- Chạm camera lần hai khi scanner của ô này chưa đóng → không mở thêm (R48): `CameraScanner` báo đóng qua `scan-bus`
  (`publishScannerClosed`, lúc unmount — mọi cách đóng: nút, mã đầu tiên, vuốt/back), nên ô không cần biết navigator.
- Đóng camera bằng "Nhập tay" → ô lấy lại focus và bàn phím: tín hiệu đóng mang cách đóng (`"type-instead"` / `"closed"`), ô gọi `focus()` sau
  `SCAN_MOBILE_LIMITS.typeInsteadFocusDelayMs` (400 ms — Android bỏ qua `focus()` khi modal còn đang đóng; nghiệm thu L6). Cách đóng khác không lấy focus.
- `feedback` hiện dưới ô (`ScanFeedbackBanner`) và, khi camera liên tục đang mở, được chuyển sang camera (`publishScanFeedback`) mỗi khi là object mới.
- Tối đa **một** đăng ký `scan-bus` cho mỗi ô: mở camera lần nữa thay đăng ký cũ; unmount thì huỷ; chế độ một lần huỷ sau mã đầu tiên.
- **Không đặt `ScanField` trong `Sheet`** (khi `__DEV__`, `useWarnInSheet` ghi `console.warn`): camera mở route toàn màn đè lên sheet, logic bàn phím
  của sheet xê dịch ô trong lúc máy quét gõ, và trạm giữ ô quét ngay trên màn (thẻ việc đang làm). Cần nhập mã → đặt `ScanField` trên màn, sheet chỉ để
  chọn / lọc / xác nhận.

## Màn `scanner` — `app/(app)/scanner.tsx`

Modal toàn màn (`presentation: fullScreenModal`), `expo-camera` `CameraView`; định dạng: **chỉ QR và Code 128** (chủ dự án duyệt 06/12/2026):
mọi nhãn StockFlow in (vị trí, LPN, nhãn vận chuyển, phiếu lấy hàng, mã vận đơn) đều mang QR + Code 128 cùng một mã (docs 03, 06, 08, 09); không màn nào
đọc mã vạch sản phẩm (EAN/UPC) — lấy hàng chỉ nhận LPN (07 BR-10), tra tồn theo đúng SKU. Màn mới cần đọc EAN/UPC → thêm định dạng cho riêng màn đó.

| Chế độ       | Dùng ở                          | Hành vi                                                                                                                               |
| ------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Một lần**  | `ScanField` thường              | đọc được → đóng → trả mã về ô gọi                                                                                                     |
| **Liên tục** | trạm đóng gói, xếp xe, lấy hàng | camera mở, mỗi mã đọc được vào hàng đợi của trạm; **cùng mã thấy lại trong 1,5s bỏ qua** (cửa sổ trượt); phản hồi hiện đè trên camera |

- Trả kết quả qua `scan-bus` (module in-memory, không persist) theo `requestId` của lần mở — không truyền callback qua route params.
- Params: `requestId` (bắt buộc), `mode` (`single` | `continuous`, mặc định `single`), `title` (mặc định "Mở camera quét mã"). Thiếu `requestId` hoặc
  `mode` lạ → không render, đóng ngay (quay lại; mở bằng link mà không có màn phía sau → về `/`). Dùng `navigation` của màn, không dùng `router`
  imperative trong lần render đầu (chưa sẵn sàng khi scanner là màn đầu tiên).
- Một lần: `onBarcodeScanned` có thể báo nhiều khung hình trước khi màn đóng → chặn bằng ref, chỉ mã đầu được gửi và `onClose` chạy một lần.
- Liên tục: lọc trùng theo **từng mã** (`createScanDeduper`), cửa sổ **trượt**: mỗi lần camera thấy mã — nhận hay bỏ — đều tính lại 1,5s, nên mã giữ trước
  camera chỉ tính **một lần** và chỉ được nhận lại khi đã ra khỏi khung ≥ 1,5s (R45: đóng gói không giới hạn over-pack phía client, đếm lại mỗi 1,5s sẽ
  sinh dòng ảo). Phản hồi đúng tự tắt sau 1,5s, sai giữ tới kết quả sau.
- Quyền: đang tải → màn trống; chưa cấp, còn hỏi được → "Cho phép dùng camera" + "Nhập tay"; bị từ chối hẳn → câu hướng dẫn + "Mở Cài đặt"
  (`Linking.openSettings`) + "Nhập tay"; **vẫn gõ tay được**. Hook của expo chỉ đọc quyền lúc mount → khi chưa cấp, đọc lại (`getPermission`, phần tử thứ ba)
  mỗi lần app về foreground (`AppState` `"active"`), bỏ lắng nghe khi đã cấp/unmount (R46).
- **Khung ngắm kiểu máy quét cầm tay** (chủ dự án yêu cầu 2026-11-30, `ScanViewfinder` + `ScanLaser`): nền mờ `header-bg/60` quanh một khung sáng 280×180 có bốn
  góc `header-ink`, vạch laser `accent` chạy lên xuống (Reduce Motion → đứng yên giữa khung), chớp xanh `positive` mỗi mã được nhận, câu hướng dẫn và nút đèn pin
  (`enableTorch`). Chỉ nhận mã có **tâm nằm trong khung** (`pickAimedCode` trong `viewfinder-geometry.ts`: tâm từ `cornerPoints`, thiếu thì `bounds`; khung đo bằng `onLayout`):
  - Một khung hình có nhiều mã (phiếu lấy hàng: QR + Code 128 mỗi dòng; kiểm thùng 4 mã/dòng; tờ nhãn bin) → lấy mã **gần tâm khung ngắm nhất** (chưa đo khung → gần tâm ảnh nhất).
  - Mã có tâm **ngoài vùng ảnh đang hiện** (ảnh phân tích rộng hơn preview) → không bao giờ nhận, kể cả khi khung chưa đo.
  - Mã không có hình học dùng được → chỉ nhận khi không có mã định vị được nào hợp lệ (để quét không im lặng hỏng). Mã ngoài khung bỏ im lặng, không báo lỗi.
  - **Bản vá native Android** (`patches/expo-camera@58.0.14.patch`, `pnpm-workspace.yaml` `patchedDependencies`; `package.json` `expo.autolinking.android.buildFromSource: ["expo-camera"]`
    để Gradle build từ mã nguồn đã vá thay vì AAR dựng sẵn): expo-camera gốc chỉ báo **mã đầu tiên** của mỗi khung hình → bản vá gửi mọi mã trong
    trường `barcodes` (mã đầu vẫn ở các trường cũ), và hạ luồng phân tích từ độ phân giải cao nhất xuống ~2 MP (đích 1600×1200, 4:3 như preview để toạ độ khớp đúng;
    Code 128 cần ≥ 2 px/module — nhãn LPN ~180 module rộng ≥ ~180 dp trong khung 280 dp là đọc được). iOS không vá (đã báo từng mã một sự kiện). Expo Go không có
    bản vá → về hành vi cũ (một mã/sự kiện). Nâng `expo-camera` → làm lại bản vá (`pnpm patch expo-camera@<bản mới>`) và kiểm trên máy thật.
  - **Đo thời gian quét** (cờ dev `EXPO_PUBLIC_SCAN_TIMING=1` lúc build, mặc định tắt, bản release không bật): `ScanTimingBadge` trên camera hiện thời gian từ lúc camera sẵn sàng
    (hoặc từ mã trước, quét liên tục) tới khi nhận mã, và số khung có mã bị bỏ; chế độ một lần hiện số của lần trước ở lần mở sau. Một lần: chớp xanh hiện `MOTION_MS.standard` rồi mới đóng; mã giao **sau khi màn đã gỡ**
    (unmount) — giao trong callback camera làm modal iOS kẹt khi ô quét điều hướng.
- Nút "Đóng" luôn ở header. Modal phủ cả `SessionExpiryBanner` (banner trao inset trên = 0 cho màn bên dưới) nên `CameraScanner` bọc nội dung
  trong **`SafeAreaProvider` riêng** (`initialMetrics` = số đo cửa sổ, vì modal toàn màn) — header tự chừa tai thỏ như mọi màn. Đừng quay lại `SafeAreaView`
  native: trong modal iOS (Expo Go) nó không đệm, tiêu đề và nút "Đóng" nằm dưới Dynamic Island (nghiệm thu 2026-11-30).
- Plugin `expo-camera` trong `app.config.ts`: chỉ quyền camera (`microphonePermission: false`, `recordAudioAndroid: false`) — app không quay video.
  **Bản iOS đầu tiên lên App Store phải kiểm ITMS-90683** (thiếu purpose string kiểu `NSMicrophoneUsageDescription` vì `expo-camera`/`expo-audio` vẫn link API micro): xem
  README, mục "Lần build iOS đầu tiên lên App Store". Đừng đổi cấu hình camera trước khi biết kết quả.
- **Quyết định còn mở cho trạm quét liên tục (P3/P4).** Trên iOS, `presentation: "fullScreenModal"` phủ cả `SessionExpiryBanner` lẫn `ReloginSheet` (cả hai nằm ở
  layout `(app)` bên dưới). Trong một ca quét liên tục dài, phiên có thể hết hạn (hoặc 401) mà người dùng không thấy gì cho tới khi đóng camera — mã quét tiếp theo
  sẽ lỗi 401. Trước khi làm trạm đóng gói / xếp xe chọn một: báo hết phiên **ngay trong `CameraScanner`** (đọc `useSessionExpiry` như `SessionExpiryBanner`), hay đóng camera và trả về
  trạm khi phiên sắp hết. Mới ghi nhận ở iOS; kiểm cả Android khi có trạm đầu tiên.

## Phản hồi — `useScanFeedback`

- Giữ ngữ nghĩa web: **đúng** = xanh + tự tắt sau 1,5s; **sai** = đỏ + giữ tới lần quét sau.
- Thêm haptics (N10): đúng `notificationAsync(Success)`, sai `notificationAsync(Error)` — kho ồn, người dùng không nhìn màn hình.
- Âm báo qua `expo-audio` (2 file âm ngắn: đúng 1046Hz/90ms, sai 220Hz/320ms — `assets/sounds/*.wav`, sinh bằng `scripts/generate-scan-tones.mjs`),
  tôn trọng cờ `muted`; công tắc âm thanh/rung ở tab Tài khoản. Cờ đọc lúc quét (`useAppStore.getState()`).
- Âm báo không giành audio focus: trước âm đầu tiên đặt một lần `setAudioModeAsync({ interruptionMode: "mixWithOthers" })` — không có nó Android xin
  `AUDIOFOCUS_GAIN_TRANSIENT` và làm dừng nhạc đang phát (nghiệm thu L9).
- Âm và rung nằm ở `src/lib/platform/feedback-effects.ts` (fire-and-forget, nuốt lỗi, chỉ log khi `__DEV__`); component chỉ dùng qua `useScanFeedback`.
- Nhịp hiển thị (đúng tắt sau 1,5s, sai giữ) nằm ở một chỗ: `useTransientFeedback` (`src/hooks/use-transient-feedback.ts`), dùng chung cho
  `useScanFeedback` và phản hồi đè trên camera liên tục.
- Screen reader: `AccessibilityInfo.announceForAccessibility`.

## Giữ nguyên logic nghiệp vụ của web

Không "cải tiến" các quy tắc dưới đây — chúng là parity (xem `web-parity.md`):

| Trạm                               | Quy tắc                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đóng gói (đơn & chuyển kho)        | Hàng đợi **tuần tự**, `scanId` mới mỗi lần quét. Lỗi nghiệp vụ 4xx → đỏ. Lỗi tạm thời (status 0, 5xx, `LOCK_TIMEOUT`, `OPTIMISTIC_LOCK`) → **dừng hàng đợi**, banner "Gửi lại lần quét này" (cùng `scanId`) / "Bỏ qua". Không giới hạn over-pack phía client                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Xếp xe                             | FIFO có khử trùng, `scanId = scanIdFor(loadId, code)`. Chỉ báo thành công khi load trả về liệt kê kiện đã lên xe. Danh sách quét lỗi lưu kv-store `session:*`; lỗi fatal đổ phần còn lại của hàng đợi vào danh sách lỗi. Kiểm tra client: trim, ≤ 48, ASCII in được `/^[\x21-\x7E]+$/`, upper-case                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Lấy hàng                           | Một ô quét cho cả phiên, camera liên tục (PICK-LPN-0303, docs 07 §4.2 bước 5): chỉ quét LPN — LPN của dòng còn mở bất kỳ xác nhận dòng đó ngay (gửi mã vị trí của chính dòng + LPN), thứ tự bất kỳ, không quét kệ; thùng đã lấy / mã lạ (kể cả mã kệ) → câu báo tại chỗ, **không gửi**. Hàng đợi tuần tự, cùng mã đang chờ chỉ tính một lần. Lỗi BE (`PICK_LOCATION_MISMATCH` / `PICK_ITEM_MISMATCH`) vẫn là quyết định cuối. "Tiếp theo: kệ Z" (lộ trình BE) chỉ là gợi ý. Báo thiếu: nút trên từng dòng của danh sách                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Kiểm thùng                         | Một ô quét cho cả phiên, camera liên tục (SPEC-0212, chủ dự án 03/12): mã được phân loại theo thùng của phiên — LPN của thùng → thành thùng hiện tại (`carton-checks`; thùng đã "Đã kiểm" → xanh nhẹ, **không gửi**); mã nhãn của phiên → `carton-label-scans` với LPN hiện tại (BE quyết: `LABEL_NOT_FOR_CARTON`, `LABEL_VOIDED`, `LABEL_REPRINT_NEEDED`…); nhãn khi chưa có LPN → "Hãy quét LPN trước", **không gửi**; mã có dạng LPN (`LPN…`) mà không thuộc phiên → **vẫn gửi** `carton-checks` để BE trả `CARTON_NOT_IN_TASK` và báo Quản lý kho (hiện câu của BE, không thành thùng hiện tại); mã khác → "Mã không thuộc phiên kiểm này", **không gửi**. Thùng hiện tại giữ sau khi đạt (quét lại nhãn = thành công nhẹ); quét LPN khác thì đổi thùng. Hàng đợi tuần tự, cùng mã đang chờ chỉ tính một lần, `Idempotency-Key` theo nội dung, tự thử lại im lặng. Mobile không in.                                                                   |
| Cất hàng (một thùng & theo chuyến) | Một ô quét, camera liên tục (chủ dự án 04/12, như lấy hàng): `classifyPutawayCode` (`putaway-scan.ts`) đọc mã — LPN của thùng nhiệm vụ / chuyến, hoặc mã dạng `LPN…` (thùng sai: vẫn gửi để BE từ chối "sai thùng") → LPN; mã khác → ô kệ; trống → bỏ. LPN và ô kệ quét **thứ tự nào cũng được**, mã thứ hai đủ cặp thì gửi đúng lời gọi cũ (`confirmations` / `placements`); mã đầu chỉ báo "Đã nhận …", hiện dấu tích dưới ô và gợi ý "Tiếp theo: …". BE từ chối → mã sai bị bỏ, mã kia giữ (ô kệ sai → quét ô kệ khác; thùng sai → quét lại thùng); mất mạng → giữ cả hai, quét lại thì gửi lại cùng `Idempotency-Key`. Đặt xong (chuyến) xoá cả hai — ô kệ không mang sang thùng khác. Hàng đợi tuần tự dùng chung `useScanQueue` (`src/hooks/use-scan-queue.ts`, cùng mã đang chờ chỉ tính một lần). Nhận thùng lên xe (chuyến, LOADING): camera liên tục, hàng đợi dừng + "Gửi lại" / "Bỏ qua" như cũ. Nút "Xác nhận cất hàng" vẫn có cho cặp đã đủ |
| Tra cứu tồn kho                    | "Mã SKU" đúng mã, upper-case, chỉ gửi khi submit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

## Test bắt buộc cho màn Trạm (§8.2)

Hàng đợi quét · gửi lại / bỏ qua · danh sách quét lỗi · chặn bấm 2 lần (`useSubmitLatch`). Tab Tài khoản có mục **"Kiểm tra quét mã"** để thử camera/âm/rung.
