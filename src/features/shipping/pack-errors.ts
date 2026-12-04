/**
 * Handover without scanning (BE-2, 04/12/2026; XUAT3-BG, XUAT4-TICK): short sentences for the refusals of "Xác nhận bàn giao" that
 * come from the pack of documents or from what the vehicle lacks. Mobile never prints and links nowhere (MOB-LINK), so "print
 * again" is said as "on the web". Mobile-only (the BE texts / web words are not synced yet). A code that is none of these →
 * `undefined`, the web table goes on.
 */

import { HANDOVER_PACK_LABELS } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";

const H = HANDOVER_PACK_LABELS;
const SHOWN_CODES = 5;

/** Sentence for a pack / label refusal of the handover; `undefined` if the code is none of them. */
export function packErrorMessage(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  switch (error.code) {
    case "LOAD_DOCUMENTS_NOT_PRINTED":
      return H.notPrinted;
    case "LOAD_DOCUMENTS_OUTDATED":
      return H.outdated;
    case "LOAD_DOCUMENTS_NOT_CONFIRMED":
      return H.errors.notConfirmed;
    case "LOAD_PLATE_MISSING":
      return H.missing.PLATE;
    case "LOAD_DRIVER_MISSING":
      return H.missing.DRIVER;
    case "LOAD_WAYBILL_MISSING":
      return H.missing.WAYBILL;
    case "LABEL_REPRINT_NEEDED":
      return H.missing.REPRINT;
    default:
      return undefined;
  }
}

/** The line under the button for cartons whose label is to be printed again: how many, and the first codes. */
export function reprintBlockerLine(count: number, codes: readonly string[], more: number): string {
  const list = codes.slice(0, SHOWN_CODES).join(", ");
  const tail = more > 0 ? ` và ${more} thùng khác` : "";
  return `${H.reprintCount(count)}: ${list}${tail}`;
}
