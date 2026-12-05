import type { z } from "zod";

import type { CartonStatus, PackStatus } from "@/constants";
import type {
  beCartonCheckLineSchema,
  beCartonCheckQueueRowSchema,
  beCartonCheckSessionSchema,
  beCartonPaymentDueSchema,
  beCartonSchema,
  beCartonShipmentSchema,
  bePrintSetSchema,
  beScanPreviewSchema,
} from "./carton-check-schemas";

/* ── DTO trên wire ───────────────────────────────────────────────────── */

export type CartonCheckQueueRowDto = z.infer<typeof beCartonCheckQueueRowSchema>;
export type CartonCheckSessionDto = z.infer<typeof beCartonCheckSessionSchema>;
export type CartonCheckLine = z.infer<typeof beCartonCheckLineSchema>;
export type CartonShipment = z.infer<typeof beCartonShipmentSchema>;
export type CartonPaymentDue = z.infer<typeof beCartonPaymentDueSchema>;
export type PrintSet = z.infer<typeof bePrintSetSchema>;
/** "Thử quét" (BE-1): mã là gì — không ghi gì. */
export type ScanPreview = z.infer<typeof beScanPreviewSchema>;

/* ── Model FE: trạng thái đổi 1-1 sang tên hiển thị nguyên văn docs, giá trị lạ → "Unknown" ── */

export type SessionStatus = PackStatus | "Unknown";
export type CartonDisplayStatus = CartonStatus | "Unknown";

export type Carton = Omit<z.infer<typeof beCartonSchema>, "status"> & {
  status: CartonDisplayStatus;
};

export type CartonCheckSession = Omit<CartonCheckSessionDto, "status" | "cartons"> & {
  status: SessionStatus;
  cartons: Carton[];
};

export type CartonCheckQueueRow = Omit<CartonCheckQueueRowDto, "status"> & {
  status: SessionStatus;
};

/* ── Input của các thao tác ──────────────────────────────────────────── */

export interface CartonCheckQueueParams {
  /** Trang đánh số từ 0 (BE PageResponse). */
  page?: number;
  size?: number;
  warehouseId?: string;
  /** `PackStatus` BE (PENDING / IN_PROGRESS / …); bỏ trống = mọi đơn đang chờ. */
  status?: string;
  /** Một phần mã task, số đơn, LPN hoặc mã nhãn của thùng, không phân biệt hoa thường (BE `search`). */
  search?: string;
  [key: string]: unknown;
}

/** "Thử quét" (BE-1): `GET tasks/{taskId}/scan-preview?code=` — chỉ đọc, BE không ghi gì. */
export interface ScanPreviewInput {
  taskId: string;
  code: string;
}

export interface CartonRemovalInput {
  taskId: string;
  lpn: string;
  /** Tình trạng thùng (≤ 500 ký tự), không bắt buộc. */
  note?: string;
}

export interface CompleteCartonCheckInput {
  taskId: string;
  /** Id lần hoàn tất — gửi lại cùng id thì BE trả lại shipment đã tạo. */
  requestId: string;
  partial: boolean;
  note?: string;
}
