/**
 * Lấy hàng quét liên tục — phần THUẦN (PICK-LPN-0303; docs 07 §4.2 bước 5, lộ trình chỉ là gợi ý). Chỉ cần quét LPN:
 * LPN của bất kỳ dòng còn mở nào của task xác nhận dòng đó ngay, thứ tự bất kỳ, không cần quét kệ. Chỉ để từ chối ngay
 * tại chỗ mã lạ; thùng đã lấy mà quét lại vẫn là thành công (không gửi BE); BE vẫn là nơi quyết định cuối
 * (PICK_LOCATION_MISMATCH / PICK_ITEM_MISMATCH).
 */

import { PICK_LINE_STATUS } from "@/constants";

import { byWalkingOrder, sameScannedCode } from "./pick-line-selectors";

import type { PickLine } from "./types";

export type PickScanResult =
  /** Thùng của dòng còn mở → xác nhận ngay, kèm mã vị trí của chính dòng đó. */
  | { kind: "confirm"; line: PickLine; locationCode: string }
  /** Thùng đã rời kệ (đã lấy / về khu chờ xuất / chờ cất lại): quét lại vẫn là quét thành công, chỉ báo nhẹ. */
  | { kind: "alreadyPicked"; lpn: string }
  | { kind: "unknown" };

const isOpen = (line: Pick<PickLine, "status">) => line.status === PICK_LINE_STATUS.OPEN;

/** Dòng đã lấy khỏi kệ — cùng tập với web (`usePickLpnScan`); Short / Cancelled không phải "đã lấy". */
const TAKEN: ReadonlySet<string> = new Set([
  PICK_LINE_STATUS.PICKED,
  PICK_LINE_STATUS.STAGED,
  PICK_LINE_STATUS.PUT_BACK,
]);

/** Dòng còn mở ở kệ, theo thứ tự đi lấy. */
export function openLinesAt(
  lines: readonly PickLine[],
  bin: string | null | undefined,
): PickLine[] {
  if (!bin) return [];
  return lines
    .filter((line) => isOpen(line) && sameScannedCode(line.locationCode, bin))
    .sort(byWalkingOrder);
}

/** Dòng vừa xác nhận xong coi như đã lấy ngay, trước khi danh sách tải lại (quét nhanh không gửi hai lần). */
export function withDone(lines: readonly PickLine[], done: ReadonlySet<string>): PickLine[] {
  return lines.map((line) =>
    done.has(line.lineId) ? { ...line, status: PICK_LINE_STATUS.PICKED } : line,
  );
}

/**
 * Một mã quét được → việc cần làm: LPN của dòng còn mở → xác nhận (gửi mã vị trí của chính dòng — BE hiện còn đòi, sau
 * này không bắt buộc, gửi vẫn đúng cả hai); LPN của dòng đã lấy / chờ xuất / chờ cất lại → thành công nhẹ, không gửi gì;
 * còn lại không thuộc task (kể cả mã kệ).
 */
export function classifyPickScan(code: string, lines: readonly PickLine[]): PickScanResult {
  const matches = (line: PickLine) => !!line.lpn && sameScannedCode(code, line.lpn);
  const carton = lines.find((line) => isOpen(line) && matches(line));
  if (carton) return { kind: "confirm", line: carton, locationCode: carton.locationCode };
  const taken = lines.find((line) => matches(line) && TAKEN.has(line.status));
  return taken?.lpn ? { kind: "alreadyPicked", lpn: taken.lpn } : { kind: "unknown" };
}

/**
 * Kệ gợi ý đi tới: kệ còn dòng mở, theo thứ tự lộ trình BE (`route`, gần nhất trước, tính lại sau mỗi lần xác nhận) nếu
 * có; kệ không có trong lộ trình (hoặc không tải được lộ trình) xếp sau theo thứ tự đi lấy. Chỉ là gợi ý (docs 07
 * BR-03.3): thùng nào quét cũng được.
 */
export function nextBin(
  lines: readonly PickLine[],
  route?: readonly { locationCode: string }[],
): string | undefined {
  const codes = lines
    .filter(isOpen)
    .sort(byWalkingOrder)
    .map((line) => line.locationCode)
    .filter((code, index, all) => all.indexOf(code) === index);
  const rank = (code: string) => {
    const at = route?.findIndex((stop) => sameScannedCode(stop.locationCode, code)) ?? -1;
    return at < 0 ? Number.MAX_SAFE_INTEGER : at;
  };
  return [...codes].sort((a, b) => rank(a) - rank(b))[0];
}
