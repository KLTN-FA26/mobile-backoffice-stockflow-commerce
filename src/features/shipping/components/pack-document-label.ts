import { HANDOVER_PACK_LABELS as H } from "@/constants/mobile";

import type { PackDocument } from "../types";

/**
 * The line of a document to tick (SPEC §6.2): `Phiếu xuất kho ${refCode}` · `Biên bản bàn giao` · `Biên bản giao nhận
 * ${refCode}` · `Sơ đồ xếp xe`. A kind the app does not know is shown by its code, so it can still be ticked (the BE wants
 * every key of the print confirmed).
 */
export function documentLabel(doc: PackDocument): string {
  const ref = doc.refCode ?? "";
  switch (doc.kind) {
    case "ISSUE_VOUCHER":
      return H.document.ISSUE_VOUCHER(ref);
    case "MANIFEST":
      return H.document.MANIFEST();
    case "DELIVERY_NOTE":
      return H.document.DELIVERY_NOTE(ref);
    case "LOADING_SHEET":
      return H.document.LOADING_SHEET();
    default:
      return ref || doc.key;
  }
}
