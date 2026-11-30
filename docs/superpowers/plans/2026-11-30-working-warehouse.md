# Kho làm việc — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đăng nhập xong thì chọn kho làm việc một lần. Mọi màn dùng kho đó; muốn đổi kho thì đổi ở chip trên header hub.

**Architecture:**
- Dùng lại `defaultWarehouseByUser` (zustand + kv-store). Hook `useWorkingWarehouse()` (`src/hooks/use-working-warehouse.ts`) tính danh sách kho chọn được và kho đang hiệu lực.
- `WarehouseGate` (components/mobile) bọc các route của root layout giống `AuthGate`, quyết định vào `(app)` hay vào `select-warehouse`.
- 7 màn bỏ bộ lọc kho, đọc `useWorkingWarehouseId()`.

**Tech Stack:** Expo Router `Stack.Protected`, zustand, TanStack Query, RNTL/Jest.

**Spec:** `docs/superpowers/specs/2026-11-30-working-warehouse-design.md`

## Global Constraints

- Không gửi `X-Warehouse-Id`. Mọi chỗ gate kho có comment `// Backend phải re-check (BR-SEC-002 WarehouseScope)`.
- Chuỗi hiển thị chỉ đặt ở `src/constants/mobile/labels.ts`.
- File feature ≤ 200 dòng, component ≤ 150 dòng, route `app/` ≤ 60 dòng. `app/**` chỉ import `features/*` và `components/*`.
- Vùng chạm ≥ 44. Bo góc và kiểu chip theo `ui-style.md`. Không hex trần.
- Commit theo conventional commit, subject viết thường, scope `shell`. Không thêm dòng ghi công cụ.

## Quyết định của người làm (spec để mở)

- **Nguồn kho chọn được ("choices"):**
  - Phạm vi `restricted`: các kho được gán. Nhãn lấy từ `useWarehouseOptions` nếu đã tải, nếu chưa thì dùng `prefix`.
  - Có quyền `warehouse-warehouses:READ`: danh sách kho ACTIVE (đã lọc theo kho được gán).
  - Không có nguồn nào (không đọc được kho và không bị giới hạn kho): **không chặn**, vào app như hiện nay, kho làm việc là `null`.
- `useDefaultWarehouseId` được đổi tên thành `useWorkingWarehouseId`, không giữ alias.

## Review Focus

1. Kho đã lưu bị ngừng hoạt động hoặc bị bỏ gán: phải quay lại màn chọn, không được giữ kho chết.
2. Đổi người dùng trên máy dùng chung: người mới không thấy kho của người cũ (đã có test cho hook cũ, giữ lại).
3. Danh sách kho tải lỗi: màn chọn hiện lỗi và nút thử lại, không hiện trạng thái trống giả.
4. Không có kho nào để chọn: có nút Đăng xuất, không bị kẹt.
5. Mở một bản ghi thuộc kho khác kho làm việc (task cất hàng, dòng trả về kệ): vẫn dùng kho của bản ghi.

---

### Task 1: Hook kho làm việc

**Files:**
- Rename: `src/hooks/use-default-warehouse-id.ts` → `src/hooks/use-working-warehouse.ts`, kèm file test tương ứng.
- Modify: 10 file đang import `useDefaultWarehouseId` (đổi tên import, chưa đổi hành vi).

**Interfaces — Produces:**
- `type WorkingWarehouseChoice = { id: string; label: string }`
- `type WorkingWarehouseState = { status: "pending" | "error" | "ready" | "choose" | "free"; choices: WorkingWarehouseChoice[]; warehouseId: string | null; retry: () => void }`
  - `free`: không có nguồn kho, không chặn.
  - `ready`: kho đã lưu nằm trong `choices`.
  - `choose`: chưa có kho, hoặc kho đã lưu không hợp lệ.
- `useWorkingWarehouse(): WorkingWarehouseState`
- `useWorkingWarehouseId(): string | null` — `warehouseId` khi `ready`, ngược lại `null`.
- Hàm thuần `resolveWorkingWarehouse(input): Omit<WorkingWarehouseState, "retry">` để test không cần render.

- [ ] Viết test cho `resolveWorkingWarehouse`:
  - restricted + kho lưu nằm trong danh sách gán → `ready`;
  - kho lưu đã bị bỏ gán → `choose`;
  - kho lưu không còn trong danh sách ACTIVE → `choose`;
  - không có quyền READ và scope `all` → `free`;
  - đang tải → `pending`; lỗi → `error`;
  - nhãn là `MÃ · Tên`, chưa có tên thì dùng prefix.
- [ ] Chạy test, xác nhận đỏ. Viết code. Chạy lại cho xanh, giữ các test đổi người dùng đã có.
- [ ] Commit `refactor(shell): resolve one working warehouse per signed-in user`.

### Task 2: Gate và màn chọn kho

**Files:**
- Create: `src/components/mobile/WarehouseGate.tsx`, `src/components/mobile/SelectWarehouseScreen.tsx`, `app/select-warehouse.tsx`, kèm test.
- Modify: `app/_layout.tsx`, `src/constants/mobile/routes.ts` (thêm `selectWarehouse: "/select-warehouse"`), `labels.ts` (khối `workingWarehouse`).

**Interfaces:**
- Consumes: `useWorkingWarehouse`, `useAppStore.setDefaultWarehouse(userId, id)`.
- Produces: `WarehouseGate({ children: (needsChoice: boolean) => ReactNode })`.
  - `pending`: hiện `CenteredSpinner`.
  - `choose`, `error`, hoặc `choose` với danh sách rỗng: `needsChoice = true`.
  - Nếu `choose` và chỉ có đúng một kho: tự gọi `setDefaultWarehouse` (trong effect) rồi chờ.

- [ ] Viết test:
  - chưa có kho → hiện màn chọn;
  - một kho → tự chọn, vào hub;
  - nhấn chọn một kho → lưu theo `userId`;
  - danh sách rỗng → có nút Đăng xuất;
  - lỗi → có nút Thử lại.
- [ ] Viết code:
  - root layout: `(app)` có guard `authenticated && !needsChoice`; `select-warehouse` có guard `authenticated && needsChoice`;
  - màn chọn dùng `Card`, các hàng nhấn được cao ≥ 56.
- [ ] Chạy lại, xác nhận xanh. Commit `feat(shell): choose the working warehouse right after sign-in`.

### Task 3: Chip đổi kho và tab Tài khoản

**Files:**
- Create: `src/components/mobile/WarehouseSwitcher.tsx` (chip + `SelectSheet`), kèm test.
- Modify: `HubMenu.tsx` (`ScreenHeader right={<WarehouseSwitcher />}`), `AccountScreen.tsx`.
- Delete: `account/DefaultWarehouseSection.tsx` và test của nó. Tab Tài khoản đặt `WarehouseSwitcher variant="field"`.

- [ ] Viết test:
  - chip hiện mã kho;
  - chọn kho khác trong sheet → `defaultWarehouseByUser[userId]` đổi;
  - trạng thái `free` → không hiện chip.
- [ ] Viết code: chip viên, `minHeight 44`, có `accessibilityLabel` "Đổi kho làm việc". Commit `feat(shell): switch the working warehouse from the hub header`.

### Task 4: Bỏ lọc kho ở 7 màn

**Files:** `PickingListScreen`, `CartonCheckQueueScreen`, `PutBackListScreen`, `CycleCountListScreen`, `MoveScreen`, `PutawayListScreen`, `WarehouseMapScreen`, kèm test của từng màn.

- [ ] Mỗi màn:
  - xoá param `warehouseId` khỏi `useListParams`;
  - xoá chip kho và ô kho trong sheet lọc (hoặc ô chọn kho trên màn);
  - đặt `warehouseId = useWorkingWarehouseId() ?? ""`.
- [ ] Không đổi `PutawayStateCard`, `TripStartCard`, `PutBackLineRoute`: kho của bản ghi vẫn ưu tiên, chỉ đổi tên hook fallback.
- [ ] Sửa test: thay các ca "đổi kho trong bộ lọc" bằng ca "dùng kho làm việc". Thêm ca: task thuộc kho khác thì vẫn dùng kho của task.
- [ ] Commit `feat(shell): every screen works in the working warehouse`.

### Task 5: Rule, validate, PR

- [ ] Cập nhật các rule:
  - `design-tokens.md` N9: "Kho làm việc: chọn một lần sau đăng nhập, đổi ở chip header hub; các màn không lọc kho riêng. Lý do: nhân viên làm theo ca, cả ca ở một kho";
  - `state-persistence.md` dòng 56;
  - `list-screen.md` dòng 35;
  - `web-parity.md`: thêm điểm lệch.
- [ ] Chạy `pnpm run validate` với `STOCKFLOW_WEB_REPO=../fe-backoffice-stockflow-commerce`, mọi bước phải pass.
- [ ] Commit `docs(rules): …`, push, mở PR.
