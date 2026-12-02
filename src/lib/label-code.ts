/**
 * Mã nhãn vận chuyển của từng thùng (mục 6, SPEC-0212 §3): `<label_code>-V<label_version>`, ví dụ
 * `SO-20261126-000001-C3-V2`. Chỉ để HIỂN THỊ ("Nhãn cũ v1…") — đúng / sai do BE quyết, mobile không dùng hàm này để kiểm.
 */

const LABEL_BARCODE = /^(.+-C\d+)-V(\d+)$/i;

/** Phiên bản ghi trên mã nhãn đã quét; không tách được (thiếu `-V`) → `undefined`. */
export function labelVersionOf(code: string): number | undefined {
  const match = LABEL_BARCODE.exec(code.trim());
  return match?.[2] ? Number(match[2]) : undefined;
}
