/**
 * Lấy hàng quét liên tục — phần THUẦN (PICK-FAST-0303; docs 07 §4.2 bước 5: các dòng liên tiếp cùng vị trí chỉ quét
 * vị trí một lần, rồi quét LPN từng thùng; lộ trình chỉ là gợi ý). Một ô quét nhận cả mã kệ lẫn mã thùng; app tự
 * phân loại theo các dòng của task và "kệ gần nhất vừa quét". Chỉ để từ chối ngay tại chỗ và bỏ bước thừa — BE vẫn là
 * nơi quyết định cuối (PICK_LOCATION_MISMATCH / PICK_ITEM_MISMATCH).
 */

import { PICK_LINE_STATUS } from "@/constants";
import { PICK_SCAN_LABELS as L } from "@/constants/mobile";

import { byWalkingOrder, sameScannedCode } from "./pick-line-selectors";

import type { PickLine } from "./types";

export type PickScanResult =
  /** Mã kệ của dòng còn mở → kệ hiện tại. */
  | { kind: "bin"; locationCode: string; remaining: number }
  /** Thùng đúng của dòng còn mở ở kệ hiện tại → xác nhận ngay. */
  | { kind: "confirm"; line: PickLine; locationCode: string }
  | { kind: "needBin" }
  | { kind: "wrongBin"; locationCode: string }
  | { kind: "alreadyPicked" }
  | { kind: "binDone"; locationCode: string }
  | { kind: "unknown" };

const isOpen = (line: Pick<PickLine, "status">) => line.status === PICK_LINE_STATUS.OPEN;
const sameBin = (a: string, b: string | null) => b !== null && sameScannedCode(a, b);

/** Dòng còn mở ở kệ, theo thứ tự đi lấy. */
export function openLinesAt(lines: readonly PickLine[], bin: string | null): PickLine[] {
  return lines
    .filter((line) => isOpen(line) && sameBin(line.locationCode, bin))
    .sort(byWalkingOrder);
}

/** Dòng vừa xác nhận xong coi như đã lấy ngay, trước khi danh sách tải lại (quét nhanh không gửi hai lần). */
export function withDone(lines: readonly PickLine[], done: ReadonlySet<string>): PickLine[] {
  return lines.map((line) =>
    done.has(line.lineId) ? { ...line, status: PICK_LINE_STATUS.PICKED } : line,
  );
}

/**
 * Một mã quét được → việc cần làm. Thứ tự: kệ của dòng còn mở; thùng của dòng còn mở (đúng kệ hiện tại → xác nhận,
 * kệ khác → từ chối nêu kệ đúng, chưa có kệ → "Quét kệ trước"); thùng đã lấy; kệ đã lấy xong; còn lại không thuộc task.
 * Quét kệ khác thì kệ hiện tại đổi — thùng sau đó được kiểm theo kệ vừa quét gần nhất.
 */
export function classifyPickScan(
  code: string,
  lines: readonly PickLine[],
  bin: string | null,
): PickScanResult {
  const open = lines.filter(isOpen);
  const atBin = open.find((line) => sameScannedCode(code, line.locationCode));
  if (atBin) {
    return {
      kind: "bin",
      locationCode: atBin.locationCode,
      remaining: openLinesAt(lines, atBin.locationCode).length,
    };
  }
  const carton = open.find((line) => !!line.lpn && sameScannedCode(code, line.lpn));
  if (carton) {
    if (bin === null) return { kind: "needBin" };
    if (sameBin(carton.locationCode, bin)) {
      return { kind: "confirm", line: carton, locationCode: carton.locationCode };
    }
    return { kind: "wrongBin", locationCode: carton.locationCode };
  }
  if (lines.some((line) => !!line.lpn && sameScannedCode(code, line.lpn))) {
    return { kind: "alreadyPicked" };
  }
  const known = lines.find((line) => sameScannedCode(code, line.locationCode));
  return known ? { kind: "binDone", locationCode: known.locationCode } : { kind: "unknown" };
}

/** Câu báo cho kết quả bị từ chối tại chỗ (không gửi BE); `bin` / `confirm` có câu riêng của trạm. */
export function pickScanRefusal(result: PickScanResult): string {
  switch (result.kind) {
    case "needBin":
      return L.needBin;
    case "wrongBin":
      return L.wrongBin(result.locationCode);
    case "alreadyPicked":
      return L.alreadyPicked;
    case "binDone":
      return L.binDone(result.locationCode);
    default:
      return L.unknown;
  }
}

/**
 * Kệ kế tiếp để đi tới: kệ còn dòng mở khác kệ hiện tại, theo thứ tự lộ trình BE (`route`, gần nhất trước) nếu có;
 * kệ không có trong lộ trình (hoặc không tải được lộ trình) xếp sau theo thứ tự đi lấy. Chỉ là gợi ý (docs 07 BR-03.3).
 */
export function nextBin(
  lines: readonly PickLine[],
  bin: string | null,
  route?: readonly { locationCode: string }[],
): string | undefined {
  const codes = lines
    .filter(isOpen)
    .sort(byWalkingOrder)
    .map((line) => line.locationCode)
    .filter((code, index, all) => all.indexOf(code) === index && !sameBin(code, bin));
  const rank = (code: string) => {
    const at = route?.findIndex((stop) => sameScannedCode(stop.locationCode, code)) ?? -1;
    return at < 0 ? Number.MAX_SAFE_INTEGER : at;
  };
  return [...codes].sort((a, b) => rank(a) - rank(b))[0];
}
