/**
 * Shipping — action-gating chuyến xe (feature-architecture §6).
 *
 * Bảng `LOAD_TRANSITIONS` (lib/domain, BE `LoadStatus`). Mọi chuyến là MỘT XE của kế hoạch xếp xe (giao nguyên chuyến,
 * docs 09 BR-08) — không còn `mode`, không còn thêm / bớt lô hay huỷ chuyến tay. Mỗi endpoint gate bằng một mã quyền
 * (BE `@RequiresPermission`): đặt xe, huỷ đặt xe, dỡ kiện, nhập mã vận đơn, bàn giao =
 * `fulfillment-dispatch:UPDATE`; huỷ có kiểm soát MỘT xe và xác nhận dỡ không quét =
 * `fulfillment-controlled-cancellations:UPDATE` (SCRUM-474, BR-14); SỬA mã vận đơn sau khi chuyến rời kho cần thêm
 * `fulfillment-waybill-corrections:UPDATE` (BR-24). UI-only — Backend phải re-check (trạng thái chuyến, kiện thuộc
 * biên bản, quyền + phạm vi kho).
 *
 * BE-2 (04/12/2026, XUAT4-XEP / XUAT4-TICK): không còn "Bắt đầu xếp xe" và quét kiện lên xe — bàn giao mở từ xe ĐÃ ĐẶT (và LOADING
 * của chuyến cũ), bằng bộ chứng từ đã in + tick đủ; "Thử quét" chỉ đọc (`fulfillment-shipments:READ`), không phải action. Mobile
 * không có "Gỡ lô khỏi xe" (chỉ web).
 */

import {
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS,
  FULFILLMENT_DISPATCH_PERMISSIONS,
  FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS,
  FULFILLMENT_WAYBILL_CORRECTION_PERMISSIONS,
  LOAD_STATUS,
  UI_LABELS,
} from "@/constants";
import { LOAD_TRANSITIONS } from "@/lib/domain/lifecycle";

import { hasPendingUnloads, remainingMilestones } from "./ftl-selectors";

import type { LoadStatus } from "@/constants";
import type { PermissionCode } from "@/lib/auth";
import type { Load, LoadApiStatus } from "./types";

const D = UI_LABELS.shipping.load.disabledReason;
const A = UI_LABELS.shipping.afterHandover;

/** Người đang đăng nhập: mã quyền (`/identity/me/permissions`). */
export interface ShippingActor {
  can: (code: PermissionCode) => boolean;
}

export type LoadActionCode =
  | "handover"
  | "printPack"
  | "removeShipments"
  | "book"
  | "cancelBooking"
  | "recordDriver"
  | "recordWaybill"
  | "correctWaybill"
  | "unload"
  | "controlledCancel"
  | "overrideUnload"
  | "recordMilestone";

interface LoadAction {
  readonly code: LoadActionCode;
  /** Mã quyền BE bảo vệ endpoint (`@RequiresPermission`). */
  readonly permission: PermissionCode;
  /** Mã quyền thêm mà dịch vụ BE kiểm riêng (sửa mã vận đơn sau khi rời kho, ghi kết quả giao). */
  readonly alsoPermission?: PermissionCode;
  readonly fromStatuses: readonly LoadApiStatus[];
  readonly targetStatus?: LoadStatus;
  /** BR-18 docs 09: bàn giao là tất cả hoặc không — chuyến có lô và mọi đơn trên xe được phép đi. */
  readonly gatesHandover?: boolean;
}

const { PLANNED, VEHICLE_BOOKED, LOADING, DISPATCHED } = LOAD_STATUS;
const UPDATE = FULFILLMENT_DISPATCH_PERMISSIONS.update;

export const LOAD_ACTIONS: readonly LoadAction[] = [
  // Bàn giao từ xe đã đặt (BE-2: không còn bước xếp xe); LOADING chỉ còn cho chuyến cũ đang xếp lúc triển khai
  {
    code: "handover",
    permission: UPDATE,
    // No `targetStatus`: the verbatim `LOAD_TRANSITIONS` (lib/domain/lifecycle.ts) lacks VEHICLE_BOOKED → DISPATCHED until the web
    // FE-2 change is synced; `fromStatuses` is the gate (BE `DispatchLoad.handOver` re-checks, 409 INVALID_LOAD_TRANSITION).
    fromStatuses: [VEHICLE_BOOKED, LOADING],
    gatesHandover: true,
  },
  // Đặt xe (đặt lại khi còn VEHICLE_BOOKED = thay thông tin), huỷ đặt xe (về PLANNED)
  { code: "book", permission: UPDATE, fromStatuses: [PLANNED, VEHICLE_BOOKED] },
  {
    code: "cancelBooking",
    permission: UPDATE,
    fromStatuses: [VEHICLE_BOOKED],
    targetStatus: PLANNED,
  },
  // WF4-DRIVER (BE PR #316): nhập tên tài xế của xe đã đặt / đang xếp, cùng mã quyền với đặt xe
  { code: "recordDriver", permission: UPDATE, fromStatuses: [VEHICLE_BOOKED, LOADING] },
  // Mã vận đơn (docs 09 §4.4): chỉ điền cho chuyến đã đặt xe, chưa huỷ; sau khi rời kho chỉ quản lý kho SỬA, kèm lý do (BR-24)
  { code: "recordWaybill", permission: UPDATE, fromStatuses: [VEHICLE_BOOKED, LOADING] },
  {
    code: "correctWaybill",
    permission: UPDATE,
    alsoPermission: FULFILLMENT_WAYBILL_CORRECTION_PERMISSIONS.update,
    fromStatuses: [DISPATCHED],
  },
  // Quét dỡ cả trên xe đã huỷ có kiểm soát (kiện bị khoá tới khi dỡ, SCRUM-474); PLANNED: dữ liệu cũ (RTM-LOADCANCEL2)
  { code: "unload", permission: UPDATE, fromStatuses: [LOADING, CANCELLED, PLANNED] },
  // SCRUM-474 UNLOAD-DESIGN điểm 2, 5, 6: huỷ có kiểm soát MỘT xe đang xếp hàng, và xác nhận dỡ kiện không quét (nhãn
  // hỏng) — chung MỘT mã quyền của quản lý kho. Backend phải re-check (BR-14).
  {
    code: "recordOutcome",
    permission: FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS.update,
    alsoPermission: FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS.approve,
    fromStatuses: [DISPATCHED],
  },
  { code: "overrideUnload", permission: CONTROLLED, fromStatuses: [LOADING, CANCELLED] },
  // Docs 09 §4.5, BR-36 (BE PR 569): Quản lý kho ghi mốc hành trình khi hãng báo lại — chỉ chuyến đã rời kho, mỗi loại mốc một
  // lần (chỉ ghi thêm, không sửa / xoá); quyền riêng `fulfillment-tracking-milestones:UPDATE`. Backend phải re-check (BR-36).
  {
    code: "recordMilestone",
    permission: FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS.update,
    fromStatuses: [DISPATCHED],
  },
];

type GateOptional = "pendingUnloads" | "carrierId" | "handoverWarnings" | "trackingMilestones";
export type LoadGateState = Pick<Load, "status" | "shipmentCount"> &
  Partial<Pick<Load, GateOptional>>;

export interface AllowedLoadAction {
  action: LoadAction;
  disabledReason?: string;
}

function transitionAllowed(status: LoadApiStatus, target: LoadStatus | undefined): boolean {
  if (!target) return true;
  return status !== "UNKNOWN" && LOAD_TRANSITIONS[status].includes(target);
}

/** Điều kiện riêng của từng thao tác ngoài trạng thái + quyền. */
function loadAllows(action: LoadAction, load: LoadGateState): boolean {
  switch (action.code) {
    // Chuyến Chưa đặt xe chỉ có việc dỡ khi còn kiện phải dỡ (RTM-LOADCANCEL2: dữ liệu cũ từ lúc hãng API huỷ đơn)
    case "unload":
      return load.status !== PLANNED || hasPendingUnloads(load);
    // Mã vận đơn nhập tay: cần đã có hãng (BR-23)
    case "recordWaybill":
    case "correctWaybill":
      return !!load.carrierId;
    // Mỗi loại mốc tối đa một lần mỗi chuyến (BR-36): ghi đủ hai mốc thì không còn việc
    case "recordMilestone":
      return remainingMilestones(load).length > 0;
    default:
      return true;
  }
}

export function allowedLoadActions(
  load: LoadGateState,
  actor: ShippingActor,
): readonly AllowedLoadAction[] {
  return LOAD_ACTIONS.filter(
    (action) =>
      action.fromStatuses.includes(load.status) &&
      transitionAllowed(load.status, action.targetStatus) &&
      actor.can(action.permission) &&
      (!action.alsoPermission || actor.can(action.alsoPermission)) &&
      loadAllows(action, load),
  ).map((action) => {
    if (action.code === "printPack") {
      // SPEC §4.3: BE từ chối in khi thiếu tài xế / biển số / mã vận đơn / còn thùng cần in lại nhãn — nói trước
      return packBlockers(load).length > 0
        ? { action, disabledReason: D.missingForPack }
        : { action };
    }
    if (!action.gatesHandover) return { action };
    if (load.shipmentCount === 0) return { action, disabledReason: D.empty };
    const blocked = (load.handoverWarnings ?? []).length > 0; // BR-18: BE từ chối cả xe (409 LOAD_HANDOVER_BLOCKED)
    return blocked ? { action, disabledReason: D.ordersBlocked } : { action };
  });
}

/** Vì sao nút "Xác nhận bàn giao" khoá (BR-18: tất cả hoặc không) — `undefined` = mở được. */
function handoverDisabledReason(load: LoadGateState): string | undefined {
  const blockers = handoverBlockers(load);
  if (blockers.length === 0) return undefined;
  const first = blockers[0];
  if (first?.kind === "empty") return D.empty;
  if (first?.kind === "documents") return D.packNotPrinted;
  if (first?.kind === "documentsOutdated") return D.packOutdated;
  if (first?.kind === "order") return D.ordersBlocked;
  return D.missingForPack;
}

export function hasLoadAction(
  actions: readonly AllowedLoadAction[],
  code: LoadActionCode,
): AllowedLoadAction | undefined {
  return actions.find(({ action }) => action.code === code);
}
