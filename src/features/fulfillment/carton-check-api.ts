/**
 * Trạm kiểm thùng & dán nhãn giao hàng — API layer, khớp BE `CartonCheckController` + `POST /tasks/{id}/packing-completion`
 * (4C-6, docs 08). Base URL của env đã gồm `/api/v1` → path không ghi `v1`.
 *
 * Kiểm thùng KHÔNG quét (BE-1, 04/12/2026): bộ mẫu in in trên web, mobile chỉ "Thử quét" (`getScanPreview`, chỉ đọc),
 * "Đã kiểm thùng" (`completeCartonCheck`) và loại thùng. Hai endpoint quét cũ (`carton-checks`, `carton-label-scans`) còn
 * ở BE nhưng mobile không gọi. Parse zod một lần tại biên.
 */

import { CARTON_STATUS, PACK_API_STATUSES, PACK_STATUS_BY_API, PAGE_SIZE } from "@/constants";

import { api } from "@/lib/api/client";

import { toFulfillmentTask } from "./api";
import {
  beCartonCheckQueuePageSchema,
  beCartonCheckSessionSchema,
  beScanPreviewSchema,
} from "./carton-check-schemas";
import { beFulfillmentTaskSchema } from "./schemas";

import type {
  Carton,
  CartonCheckQueueParams,
  CartonCheckQueueRow,
  CartonCheckSession,
  CartonCheckSessionDto,
  CartonRemovalInput,
  CompleteCartonCheckInput,
  ScanPreview,
  ScanPreviewInput,
  SessionStatus,
} from "./carton-check-types";
import type { FulfillmentTask } from "./types";
import type { CartonApiStatus, PackApiStatus } from "@/constants";
import type { PaginatedResponse } from "@/lib/api/query-factory";

const FULFILLMENT_PATH = "/fulfillment";
const QUEUE_PATH = `${FULFILLMENT_PATH}/packing-queue`;

const taskPath = (taskId: string) => `${FULFILLMENT_PATH}/tasks/${encodeURIComponent(taskId)}`;
const cartonPath = (taskId: string, lpn: string) =>
  `${taskPath(taskId)}/cartons/${encodeURIComponent(lpn)}`;

/** `PackStatus` BE → tên hiển thị; giá trị lạ (schema đã đổi thành UNKNOWN) → "Unknown". */
export function displaySessionStatus(status: string): SessionStatus {
  const known = PACK_API_STATUSES.find(
    (candidate): candidate is PackApiStatus => candidate === status,
  );
  return known ? PACK_STATUS_BY_API[known] : "Unknown";
}

function displayCartonStatus(status: string): Carton["status"] {
  const known = (Object.keys(CARTON_STATUS) as CartonApiStatus[]).find(
    (candidate) => candidate === status,
  );
  return known ? CARTON_STATUS[known] : "Unknown";
}

export function toCartonCheckSession(dto: CartonCheckSessionDto): CartonCheckSession {
  return {
    ...dto,
    status: displaySessionStatus(dto.status),
    cartons: dto.cartons.map((carton) => ({
      ...carton,
      status: displayCartonStatus(carton.status),
    })),
  };
}

const parseSession = (data: unknown): CartonCheckSession =>
  toCartonCheckSession(beCartonCheckSessionSchema.parse(data));

/* ── Hàng chờ ────────────────────────────────────────────────────────── */

/**
 * Đơn đã lấy hàng xong, thùng ở khu xuất hàng, đơn vừa thao tác trước (docs 08 §4.1 bước 1); chỉ các kho người gọi được xem.
 * Bỏ trống `status` = Tất cả (`ALL`, kể cả phiên đã kiểm xong); `QUEUED` = còn việc kiểm; trạng thái lạ → 400 `UNSUPPORTED_PARAMETER`.
 */
export async function listCartonCheckQueue(
  params: CartonCheckQueueParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<CartonCheckQueueRow>> {
  const { data } = await api.get<unknown>(QUEUE_PATH, {
    params: {
      page: Math.max(0, params.page ?? 0),
      size: params.size ?? PAGE_SIZE.md,
      warehouseId: params.warehouseId || undefined,
      status: params.status || "ALL",
      search: params.search?.trim() || undefined,
    },
    signal,
  });
  const page = beCartonCheckQueuePageSchema.parse(data);
  return {
    ...page,
    items: page.items.map((row) => ({ ...row, status: displaySessionStatus(row.status) })),
  };
}

/* ── Phiên kiểm thùng ────────────────────────────────────────────────── */

/** Đọc phiên — đọc được cả trước khi bắt đầu (thùng chưa nhận hiện `To Check`, chưa có `packageId`). */
export async function getCartonCheckSession(
  taskId: string,
  signal?: AbortSignal,
): Promise<CartonCheckSession> {
  const { data } = await api.get<unknown>(`${taskPath(taskId)}/packing-session`, { signal });
  return parseSession(data);
}

/**
 * Nhân viên kho bắt đầu kiểm thùng (docs 08 §4.1 bước 2): PENDING → IN_PROGRESS, ghi người bắt đầu. Gọi lại bởi chính
 * người đó thì trả nguyên phiên; người khác → 409 `PACKING_TAKEN` (quản lý kho không bị chặn); 409 `PACKING_NOT_READY`
 * khi thùng chưa về khu xuất hàng (task còn STAGED).
 */
export async function startCartonCheck(taskId: string): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(`${taskPath(taskId)}/packing-start`);
  return parseSession(data);
}

/**
 * "Thử quét" (BE-1): mã là LPN, nhãn (phiên bản nào, có phải mới nhất không) hay lạ; thùng nào, đơn nào, có thuộc phiên này
 * không. KHÔNG ghi gì (không khoá, không audit). Quyền `fulfillment-packages:READ`. 400 `VALIDATION_FAILED` khi mã trống /
 * dài quá 64 ký tự.
 */
export async function getScanPreview(
  { taskId, code }: ScanPreviewInput,
  signal?: AbortSignal,
): Promise<ScanPreview> {
  const { data } = await api.get<unknown>(`${taskPath(taskId)}/scan-preview`, {
    params: { code },
    signal,
  });
  return beScanPreviewSchema.parse(data);
}

/**
 * Loại thùng hư hỏng khỏi đơn (docs 08 §4.2 bước 4): Removed, vào hàng chờ cất lại để cất nguyên thùng vào khu
 * QUARANTINE. Gửi lại → 200; thùng đã vào shipment → 409 `PACKAGE_SHIPPED`.
 */
export async function removeCarton({
  taskId,
  lpn,
  note,
}: CartonRemovalInput): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(
    `${cartonPath(taskId, lpn)}/removal`,
    note ? { note } : undefined,
  );
  return parseSession(data);
}

/* ── Hoàn tất ────────────────────────────────────────────────────────── */

/**
 * "Đã kiểm thùng": các thùng chưa loại, chưa vào shipment thành MỘT shipment READY_TO_DISPATCH (`shipmentId` trong câu trả
 * lời), thùng thành Labeled. Thứ tự kiểm của BE (docs 08 §4.4 bước 8, BE-1 04/12/2026): bộ mẫu in đã in một lần (409
 * `PACK_PRINT_SET_NOT_PRINTED`), mọi thùng có nhãn (409 `LABEL_NOT_PRINTED`) và nhãn hiện tại đã in (409
 * `LABEL_REPRINT_NEEDED`), có ít nhất một thùng (409 `PACK_NOTHING_TO_SHIP`), thiếu thùng thì phải `partial` + `note` và
 * đơn phải được Sale cho phép (409 `PACK_PARTIAL_NOT_ALLOWED`). Còn đợt BEFORE_DELIVERY chưa thu → vẫn HTTP 200, kèm
 * `paymentDue` (cảnh báo, bước 9).
 */
export async function completeCartonCheck({
  taskId,
  requestId,
  partial,
  note,
}: CompleteCartonCheckInput): Promise<FulfillmentTask> {
  const { data } = await api.post<unknown>(`${taskPath(taskId)}/packing-completion`, {
    requestId,
    partial,
    note: partial ? note : undefined,
  });
  return toFulfillmentTask(beFulfillmentTaskSchema.parse(data));
}
