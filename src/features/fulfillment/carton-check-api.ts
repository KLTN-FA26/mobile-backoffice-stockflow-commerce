/**
 * Trạm kiểm thùng & dán nhãn giao hàng — API layer, khớp BE `CartonCheckController` + `POST /tasks/{id}/packing-completion`
 * (4C-6, docs 08). Base URL của env đã gồm `/api/v1` → path không ghi `v1`.
 *
 * Quét LPN, dán nhãn, in lại, loại thùng đều gửi lại được mà không ghi hai lần (BE trả 200, không đổi gì); in lại gửi
 * `fromVersion`, hoàn tất gửi `requestId`. Parse zod một lần tại biên.
 */

import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { CARTON_STATUS, PACK_API_STATUSES, PACK_STATUS_BY_API, PAGE_SIZE } from "@/constants";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { toFulfillmentTask } from "./api";
import { beCartonCheckQueuePageSchema, beCartonCheckSessionSchema } from "./carton-check-schemas";
import { beFulfillmentTaskSchema } from "./schemas";

import type {
  Carton,
  CartonCheckQueueParams,
  CartonCheckQueueRow,
  CartonCheckSession,
  CartonCheckSessionDto,
  CartonLabelScanInput,
  CartonRemovalInput,
  CartonReprintInput,
  CartonScanInput,
  CartonSelectionInput,
  CompleteCartonCheckInput,
  SessionStatus,
  ShippingLabelsPdf,
} from "./carton-check-types";
import type { FulfillmentTask } from "./types";
import type { CartonApiStatus, PackApiStatus } from "@/constants";
import type { PaginatedResponse } from "@/lib/api/query-factory";

const FULFILLMENT_PATH = "/fulfillment";
const QUEUE_PATH = `${FULFILLMENT_PATH}/packing-queue`;
const DEFAULT_LABELS_FILE = "shipping-labels.pdf";
const FILE_NAME = /filename="?([^";]+)"?/i;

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
 * Đơn đã lấy hàng xong, thùng ở khu xuất hàng, cũ nhất trước (docs 08 §4.1 bước 1); chỉ các kho người gọi được xem.
 * Bỏ trống `status` = đang chờ (PENDING, IN_PROGRESS); trạng thái lạ → 400 `UNSUPPORTED_PARAMETER`.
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
      status: params.status || undefined,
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
 * Một LPN được quét (docs 08 §4.2 bước 3): thùng To Check → Checked; quét lại thùng đã kiểm → 200, không đổi gì;
 * LPN không thuộc task → 409 `CARTON_NOT_IN_TASK`.
 */
export async function checkCarton({ taskId, lpn }: CartonScanInput): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(`${taskPath(taskId)}/carton-checks`, { lpn });
  return parseSession(data);
}

/**
 * Phát nhãn vận chuyển v1 (mục 6, SPEC-0212 §3; A1 · LC-IN-0212: gọi ngay sau `packing-start`): cho các thùng được chọn,
 * hoặc mọi thùng chưa có nhãn khi không chọn. KHÔNG đổi trạng thái thùng (kiểm thùng là quét cặp LPN + nhãn) và không khoá đơn
 * (chủ dự án 02/12). 409 `PACK_ORDER_ON_HOLD`; 422 `CARTON_SPEC_UNMEASURED` nêu các SKU thiếu quy cách (BR-07, cả loạt
 * không phát được). Gọi lại → 200, không đổi gì. Sau đó lấy PDF bằng `printShippingLabels`.
 */
export async function issueCartonLabels({
  taskId,
  lpns,
}: CartonSelectionInput): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(
    `${taskPath(taskId)}/carton-labels`,
    lpns && lpns.length > 0 ? { lpns: [...lpns] } : undefined,
  );
  return parseSession(data);
}

/**
 * Ô dưới của kiểm thùng (mục 6): `{lpn, labelCode}` — mã trên nhãn vận chuyển dán cho thùng vừa quét. Nhãn phải là của ĐÚNG thùng
 * `lpn` (bản mới nhất; mã thiếu `-V` coi là bản mới nhất). Đạt → thùng `LABELED` + `labelVerified` = "Đã kiểm". Lỗi theo
 * SPEC-0212 §1.2 (`LABEL_*`, `LPN_SCANNED_AS_LABEL`); nhãn thùng khác → `LABEL_NOT_FOR_CARTON`, không đổi chỗ nhãn. Gửi lại cùng
 * `Idempotency-Key` → BE trả đúng kết quả lần trước.
 */
export async function verifyCartonLabel({
  taskId,
  lpn,
  labelCode,
  idempotencyKey,
}: CartonLabelScanInput): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(
    `${taskPath(taskId)}/carton-label-scans`,
    { lpn, labelCode },
    idempotencyRequestConfig(idempotencyKey),
  );
  return parseSession(data);
}

/**
 * Nhãn rách / mất in lại (docs 08 BR-08): phiên bản nhãn +1, nhãn cũ vô hiệu; thùng phải quét lại cặp LPN + nhãn mới
 * (mục 6). Mọi thùng có nhãn, chưa loại. Chỉ người bắt đầu phiên hoặc quản lý kho, kể cả khi phiên đã Completed. `fromVersion` = phiên bản đang dán: gửi lại sau khi thùng đã qua phiên bản đó → 200,
 * không đổi gì.
 */
export async function reprintCartonLabel({
  taskId,
  lpn,
  fromVersion,
  reason,
}: CartonReprintInput): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(`${cartonPath(taskId, lpn)}/label-reprint`, undefined, {
    params: { fromVersion, reason },
  });
  return parseSession(data);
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

const errorOf = (status: number, bytes: ArrayBuffer): ApiError => {
  try {
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof body === "object" && body !== null) {
      const { errorCode, message, correlationId } = body as Record<string, unknown>;
      return new ApiError(
        status,
        typeof errorCode === "string" ? errorCode : `HTTP_${status}`,
        typeof message === "string" ? message : "",
        undefined,
        typeof correlationId === "string" ? correlationId : undefined,
      );
    }
  } catch {
    // Not JSON: fall through to the bare status.
  }
  return new ApiError(status, `HTTP_${status}`, "");
};

/**
 * Nhãn giao hàng dạng PDF, mỗi thùng một trang 100 × 150 mm (SPEC-0212 §3): không chọn = mọi thùng có nhãn, chưa loại,
 * chưa vào shipment (cả phiên một lần in); có `lpns` = đúng các thùng đó (kể cả thùng đã vào shipment, để in lại);
 * thùng chưa có nhãn → `LABEL_NOT_PRINTED`. Không đổi gì ở BE.
 *
 * Mobile (adapted): PDF tải dạng `arraybuffer`, ghi vào thư mục cache (`expo-file-system`) rồi mở bằng hộp in / chia sẻ
 * của máy (`openShippingLabels`). Nhận mọi status: body lỗi là JSON trong dữ liệu nhị phân nên tự giải mã thành `ApiError`.
 */
export async function printShippingLabels({
  taskId,
  lpns,
}: CartonSelectionInput): Promise<ShippingLabelsPdf> {
  const response = await api.post<ArrayBuffer>(
    `${taskPath(taskId)}/shipping-labels`,
    lpns && lpns.length > 0 ? { lpns: [...lpns] } : undefined,
    {
      responseType: "arraybuffer",
      headers: { Accept: "application/pdf, application/json" },
      validateStatus: () => true,
    },
  );
  if (response.status < 200 || response.status >= 300)
    throw errorOf(response.status, response.data);
  const disposition: unknown = response.headers["content-disposition"];
  const fileName = typeof disposition === "string" ? FILE_NAME.exec(disposition)?.[1] : undefined;
  const name = fileName ?? DEFAULT_LABELS_FILE;
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(new Uint8Array(response.data));
  return { uri: file.uri, fileName: name };
}

/** Mở PDF nhãn bằng hộp in / chia sẻ của máy: một hộp cho cả phiên (A1 · LC-IN-0212). */
export function openShippingLabels(pdf: ShippingLabelsPdf): Promise<void> {
  return Sharing.shareAsync(pdf.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
}

/* ── Hoàn tất ────────────────────────────────────────────────────────── */

/**
 * Các thùng đã dán nhãn chưa vào shipment thành MỘT shipment READY_TO_DISPATCH (`shipmentId` trong câu trả lời). Thứ tự
 * kiểm của BE (docs 08 §4.4 bước 8): mọi thùng Labeled hoặc Removed (409 `PACKING_INCOMPLETE`), có ít nhất một thùng
 * Labeled (409 `PACK_NOTHING_TO_SHIP`), thiếu thùng thì phải `partial` + `note` và đơn phải được Sale cho phép (409
 * `PACK_PARTIAL_NOT_ALLOWED`). Còn đợt BEFORE_DELIVERY chưa thu → vẫn HTTP 200, kèm `paymentDue` (cảnh báo, bước 9).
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
