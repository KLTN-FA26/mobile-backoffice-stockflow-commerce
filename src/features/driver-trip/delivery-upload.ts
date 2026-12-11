/**
 * Tải một file trên máy lên chỗ có chữ ký (cùng cơ chế POD của BE, `StagedUploads`): băm SHA-256 (hex thường) và đọc kích thước
 * bằng `expo-file-system` (`File.digest`, `File.size`), xin chỗ tải, rồi PUT nguyên các byte lên `uploadUrl` với đúng `headers` đã
 * ký (`File.upload`, BINARY_CONTENT) — không qua axios của app, vì header của `api` làm sai chữ ký. `uploadUrl` là thông tin xác
 * thực ngắn hạn: không log, không lưu.
 */

import { File, UploadType } from "expo-file-system";

import type { LocalFile, UploadSlot } from "./types";

/** Kho lưu trữ từ chối byte (chữ ký hết hạn, sai byte) hoặc không tới được kho. Lỗi xin chỗ tải vẫn là `ApiError` của BE. */
export class PhotoUploadError extends Error {
  constructor(readonly status: number | null) {
    super(`Photo upload failed${status === null ? "" : ` (${status})`}`);
    this.name = "PhotoUploadError";
  }
}

export interface FileDeclaration {
  fileName: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
}

/** Trả `uploadId` để gắn vào kết quả giao / sự cố. */
export async function uploadLocalFile(
  local: LocalFile,
  declare: (file: FileDeclaration) => Promise<UploadSlot>,
): Promise<string> {
  const file = new File(local.uri);
  const sha256 = await file.digest("SHA-256");
  const slot = await declare({
    fileName: local.name,
    contentType: local.contentType,
    sizeBytes: file.size,
    sha256,
  });
  let status: number;
  try {
    const result = await file.upload(slot.uploadUrl, {
      httpMethod: "PUT",
      uploadType: UploadType.BINARY_CONTENT,
      headers: slot.headers,
    });
    status = result.status;
  } catch {
    throw new PhotoUploadError(null);
  }
  if (status < 200 || status >= 300) throw new PhotoUploadError(status);
  return slot.uploadId;
}
