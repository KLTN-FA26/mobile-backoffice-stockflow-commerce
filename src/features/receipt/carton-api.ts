/**
 * Nhãn thùng — BE `POST /api/v1/inventory/stock-packages/labels` (StockPackageController, SCRUM-473).
 * Thành công trả PDF; lỗi vẫn là JSON envelope. Quyền `inventory-stock-packages:CREATE` (Backend phải re-check —
 * FE chỉ ẩn nút).
 *
 * Mobile (adapted): React Native không có Blob tải về để xem — PDF tải dạng `arraybuffer`, ghi vào thư mục cache
 * (`expo-file-system`) và trả `uri` để mở bằng trình xem PDF của máy (`openCartonLabels`). Request này nhận mọi
 * status: body lỗi là JSON trong dữ liệu nhị phân, nên tự giải mã thành `ApiError` (giữ mã lỗi BE).
 */
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import type { CartonLabelFormat } from "@/constants";

const LABELS_PATH = "/inventory/stock-packages/labels";
const DEFAULT_FILE_NAME = "carton-labels.pdf";
const FILE_NAME = /filename="?([^";]+)"?/i;

/** Một trong hai: mọi thùng còn hiệu lực của dòng phiếu nhận, hoặc in lại các thùng theo LPN (≤ 500). */
export type PrintCartonLabelsInput =
  | { receiptLineId: string; lpns?: never; format: CartonLabelFormat }
  | { receiptLineId?: never; lpns: readonly string[]; format: CartonLabelFormat };

export interface CartonLabelsPdf {
  /** The PDF saved in the app's cache. */
  uri: string;
  fileName: string;
}

function errorOf(status: number, bytes: ArrayBuffer): ApiError {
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
}

export async function printCartonLabels(input: PrintCartonLabelsInput): Promise<CartonLabelsPdf> {
  const body = input.receiptLineId
    ? { receiptLineId: input.receiptLineId, format: input.format }
    : { lpns: [...(input.lpns ?? [])], format: input.format };
  const response = await api.post<ArrayBuffer>(LABELS_PATH, body, {
    responseType: "arraybuffer",
    headers: { Accept: "application/pdf, application/json" },
    validateStatus: () => true,
  });
  if (response.status < 200 || response.status >= 300)
    throw errorOf(response.status, response.data);
  const disposition: unknown = response.headers["content-disposition"];
  const fileName =
    (typeof disposition === "string" ? FILE_NAME.exec(disposition)?.[1] : undefined) ??
    DEFAULT_FILE_NAME;
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(new Uint8Array(response.data));
  return { uri: file.uri, fileName };
}

/** Opens the saved PDF with the phone's own viewer / share sheet (in ấn chỉ xem — D4). */
export function openCartonLabels(pdf: CartonLabelsPdf): Promise<void> {
  return Sharing.shareAsync(pdf.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
}
