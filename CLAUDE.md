# StockFlow Mobile — CLAUDE.md

## Phạm vi

App React Native **"StockFlow Backoffice"** cho nhân sự back-office/kho làm việc trên điện thoại (Android + iOS). Port các màn **đã có trên web** `stockflow-ui`
thuộc 3 mảng **Nhập hàng · Kho · Thực hiện đơn** (+ tab Tài khoản). Style giống web (Ink + Blue, style Vercel), bố cục tinh chỉnh cho mobile; nghiệp vụ, mã quyền,
action-gating, thông báo lỗi **đồng bộ 1-1 với web**.

- **Chỉ nhân viên kho và tài xế đăng nhập** (chủ dự án chốt 2026-11-30; tài xế thêm ở P4, 11/12/2026): tài khoản không có vai trò `WAREHOUSE_STAFF` hay `DRIVER`
  bị từ chối ở đăng nhập / đăng nhập lại, phiên đã lưu bị đăng xuất (`src/lib/auth/mobile-access.ts`). Bên trong app, màn / tab thấy được quyết định theo **mã quyền**
  (tài xế: `driver-trips:*` → tab "Chuyến của tôi", feature `driver-trip`).
- Nghiệp vụ: `D:\FPTU\docs\docs\` (BRD 18 module) — xung đột nghiệp vụ: **docs thắng**.
- Hợp đồng BE: `origin/develop` của `be-backoffice-stockflow-commerce`. Nguồn web: `origin/develop` của `stockflow-ui` (repo ở `STOCKFLOW_WEB_REPO`, mặc định `../stockflow-ui`; chỉ đọc).
- Spec: `docs/superpowers/specs/2026-10-25-stockflow-mobile-backoffice-design.md` · Plan: `docs/superpowers/plans/`. Đọc hàng của module ở spec §5 trước khi làm.
- **Ngoài phạm vi:** storefront; Load plan và Loại xe (nút dẫn sang đó ẩn, ghi chú "thực hiện trên web"); Dashboard; Mua hàng; Master data; Platform; in ấn (chỉ xem trên màn hình);
  mock mode (app luôn gọi BE thật, test dùng fixture); offline queue; push; crash reporting; OTA.

**Stack:** Expo SDK 58 (RN 0.88, React 19.3) + Expo Router · NativeWind 4 · TanStack Query 5 + axios · zod + react-hook-form · zustand (+ `expo-sqlite/kv-store`) ·
expo-secure-store · FlashList · @gorhom/bottom-sheet · sonner-native · lucide-react-native · reanimated · expo-camera/haptics/audio · Jest (`jest-expo`) + RNTL · pnpm 10.9.0.
Chỉ dùng module có trong **Expo Go SDK 58**; phiên bản native lấy theo `pnpm exec expo install <pkg>`, không tự chọn bản.

## Luật chi tiết nằm ở `.claude/rules/` — tự nạp theo file đang sửa

| Rule                      | Áp dụng khi sửa                                                                                                                                    |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feature-architecture.md` | `src/features/**`, `app/**` — 7 file + `errors.ts`, ranh giới import (ESLint), giới hạn dòng                                                       |
| `api-conventions.md`      | `src/lib/api/**`, `src/lib/auth/**`, `features/**/{api,queries,mutations,schemas,errors}.ts` — client, phiên, query key, zod, mọi trạng thái có UI |
| `design-tokens.md`        | mọi `.tsx`, `src/lib/tokens.ts` — token, lệnh cấm, dark mode, nâng cấp N1–N10                                                                      |
| `ui-style.md`             | mọi `.tsx` — phong cách hình (header sáng, thẻ bo 16 không viền, một khối xanh nhấn, chip icon tròn, CTA viên) theo shot Dribbble chủ dự án chọn   |
| `mobile-backoffice.md`    | `app/**`, `features/**/components/**`, `components/mobile/**` — 5 loại màn, BottomActionBar, action-gating                                         |
| `list-screen.md`          | màn Danh sách — SearchField, FilterChips, RecordCard, FlashList, trạng thái                                                                        |
| `shared-components.md`    | `src/components/**` — tra trước khi viết component mới                                                                                             |
| `state-persistence.md`    | hooks, store, platform, auth — route params vs kv-store vs zustand vs SecureStore                                                                  |
| `scanning.md`             | `ScanField`, màn scanner, trạm quét — logic hàng đợi giữ đúng web                                                                                  |
| `web-parity.md`           | `port-manifest.json`, `src/constants/**`, `src/lib/**`, `features/**` — verbatim/adapted, "sửa web trước", G1–G18                                  |
| `testing.md`              | `*.test.*` — lifecycle + action-gating + BR test bắt buộc, coverage                                                                                |

**Xung đột:** nghiệp vụ → docs thắng. Kỹ thuật → spec thắng.

## Luật không được vi phạm

- **pnpm 10.9.0** (`.npmrc` `node-linker=hoisted`) — cấm npm/yarn/bun để cài (hook chặn).
- TypeScript strict, alias `@/*` → `src/*`; cấm `any`, `@ts-ignore`, `!` non-null, `as unknown as` không lý do.
- Không hex trần ngoài `src/lib/tokens.ts`; không gradient; không hồng/magenta/fuchsia; không import `@/lib/mock-data` — `pnpm run lint` bắt.
- Không hardcode chuỗi hiển thị: dùng `src/constants/**` (copy web) hoặc `src/constants/mobile/**`.
- **Không sửa tay** file `verbatim` trong `port-manifest.json`, `src/components/ui/**` (khoá khi file đã có trên `main`), `.env*` trừ `.env.example` (hook chặn sửa; settings cấm đọc `.env`, `.env.local`,
  `.env.{development,production,test}` và bản `.local`). Đổi file verbatim → sửa web rồi `pnpm sync:pull`.
- Ranh giới: `features/A` không import `features/B`; `components/shared` không import `features/*` hay `lib/api/*`; `app/**` chỉ import `features/*` + `components/*`; `src/constants` là tầng thấp nhất.
- File feature ≤ 200 dòng, component ≤ 150 dòng, file route trong `app/` ≤ 60 dòng.
- **Chỉ làm theme sáng** (chủ dự án chốt 2026-11-30): màn mới chỉ thiết kế và kiểm trên theme sáng, không cần kiểm dark mode.
- Token màu (light/dark) đúng bảng spec §4.1; bo góc theo `ui-style.md` (thẻ 16, ô nhập/nút 12, nút chính viên, badge 8); control 44–52px; vùng chạm ≥ 44pt; `maxFontSizeMultiplier` 1.3; motion 120–180ms.
- Trạng thái chỉ hiển thị qua `<StatusDot domain status>`, tên trạng thái nguyên văn theo docs/web.
- Token đăng nhập chỉ ở **expo-secure-store**; dữ liệu khác ở kv-store; dữ liệu phiên tạm namespace `session:`, TTL 24h.
- API: `EXPO_PUBLIC_API_URL` gồm `/api/v1`. **BE thật đã deploy: `https://api.stockflow.io.vn/api/v1`** — chạy/xem app luôn trỏ vào đó, **không** dựng BE local
  (Docker, `mvn spring-boot:run`) trừ khi người dùng yêu cầu. BE cho phép CORS `http://localhost:*`. **Không gửi `X-Warehouse-Id`**;
  luôn gửi `Accept-Language: vi`, `X-Correlation-Id`, `User-Agent: StockFlowMobile/<version> (<OS> <version>; <model>)`.
- Mọi `BR-xx` encode trong zod refine / transition table có comment cite docs; mọi chỗ gate nút/quyền trong UI có `// Backend phải re-check (BR-xx)`.
- Giữ đúng hành vi web ở các điểm lệch G1–G18; không bịa record/nghiệp vụ; màn web "Đang phát triển" → `ComingSoon`.
- Định danh app: tên "StockFlow Backoffice", slug `stockflow-backoffice`, bundle/package `vn.stockflow.backoffice`.

## Quy trình làm việc

Mỗi task = **một module = một PR**, qua `/port <feature>` (skill `port-from-web`): đọc docs + web → chọn file domain → `sync:add` (verbatim/adapted) → `api`/`queries`/`mutations` adapted → màn theo
`mobile-screen` → test bắt buộc → `pnpm run validate`. Feature: `receipt` · `return` (phiếu hàng hoàn, thêm 2026-11-30) · `putaway` (thêm 2026-11-30) · `inventory` · `inventory-item` · `move` · `warehouse-map` (bản đồ 2D chỉ xem, thêm 2026-11-30) · `order` · `fulfillment` · `shipping` (`transfer` đã bỏ theo web).

### BẮT BUỘC trước khi báo "xong"

Chạy **`pnpm run typecheck`**, **`pnpm run lint`** và **chỉ test của phần đã sửa** (`pnpm exec jest <file test / thư mục bị ảnh hưởng>`),
rồi **dán output thật**. Chủ dự án chốt 2026-11-30: không chạy cả bộ test (~2100 test, máy quá tải gây timeout giả); CI chạy đủ
`pnpm run validate`. Sửa script/hook → thêm `pnpm run test:scripts`; sửa file trong `port-manifest.json` → thêm `pnpm sync:check`.

- **Chưa chạy đủ các bước trên thì KHÔNG được nói task đã xong.** Báo rõ đã chạy test nào. Không suy đoán "chắc là pass".
- Còn lỗi → phân biệt **lỗi mình gây ra** với **lỗi có sẵn trên baseline** (`git stash -u` → chạy lại → so số lượng). Lỗi của mình → sửa xong mới báo. Lỗi có sẵn → báo người dùng, không tự sửa ngoài phạm vi.
- TDD: viết test đỏ trước, code xanh sau.

### Git

- **Nhánh làm việc luôn checkout từ `develop`:** `git fetch origin && git switch -c feature/<tên> origin/develop` (hoặc `fix/*`, `chore/*`). PR nhắm vào **`develop`**, không nhắm vào `main`.
  Không sửa thẳng `main`/`develop`. Hook `guard-branch` chặn Edit/Write file trong repo khi đang ở `main`/`develop`/HEAD tách rời, hoặc khi nhánh mang commit chỉ có trên `main`
  (tách từ main) — gặp thì `git rebase --onto origin/develop origin/main`.

Conventional commit, subject **viết thường** đầu câu, scope thuộc: `receipt` `putaway` `inventory` `inventory-item` `warehouse-map` `transfer` `move` `order` `picking` `packing` `shipping` `auth` `shell` `shared` `ui` `scan`
`sync` `config` `deps` `ci` `rules`. **Không** thêm `Co-Authored-By` / "Generated with" / bất kỳ dòng ghi công cụ nào (`includeCoAuthoredBy: false`; xem skill `git-commits`).

## Xem app chạy thật

- Điện thoại / emulator: `pnpm start` (Expo Go), `.env` đã trỏ BE deploy.
- **Browser (browser pane của Claude):** app chưa hỗ trợ web trên `main`. Nhánh `demo/web-preview` thêm `react-native-web`, shim
  `expo-secure-store` + `expo-sqlite/kv-store` sang `localStorage` (qua `metro.config.js`, chỉ platform web) và cấu hình `expo-web` trong
  `.claude/launch.json` → `preview_start {name: "expo-web"}`. Chỉ để xem/demo, **không merge vào `main`** (token nằm trong `localStorage`).
  Đăng nhập trên BE deploy là tài khoản thật: người dùng tự nhập, Claude không gõ mật khẩu.

## Công cụ có sẵn

| Loại    | Tên                                                                                                                                                                     |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Command | `/port <feature>` · `/sync-web` · `/validate` · `/design-check` · `/fix-lint`                                                                                           |
| Agent   | `architecture-reviewer` · `design-reviewer` (read-only)                                                                                                                 |
| Skill   | `port-from-web` · `mobile-screen` · `zod-br-schema` · `status-badge` · `git-commits`                                                                                    |
| Hook    | `guard-package-manager` (chặn npm/yarn/bun) · `guard-protected-files` · `guard-branch` (chỉ sửa trên nhánh tách từ develop) · `format-changed-file` · `remind-validate` |
| Script  | `pnpm sync:check` · `sync:add` · `sync:pull` · `sync:ack` — đồng bộ với web qua `port-manifest.json`                                                                    |

## Code style bắt buộc

- **Import theo thứ tự:** external → `@/constants` → `@/lib`/`@/hooks` → `@/features` → `@/components` → relative → `import type` (tách riêng, cuối). Nhóm cách nhau 1 dòng trống, trong nhóm sort alphabet (ESLint `import/order`).
- Chưa biết type → `unknown` + narrow / zod parse; `catch (e: unknown)` + type guard. `useMemo`/`useCallback` chỉ khi có bằng chứng profiler.
- Không `Text`/`Pressable`/`Button`/`TextInput`/`TouchableOpacity` của `react-native` trong `features/**` và `app/**` — dùng `@/components/ui`. Danh sách dùng `FlashList`.
- Chuỗi status lấy từ `src/constants/statuses.ts` (nguồn cho zod enum + status-map + lifecycle) — không gõ tay lại.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:

- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
