/**
 * "Đã kiểm thùng" refused because of the print (BE-1, 04/12/2026): the set was never printed or is out of date, a carton has no label, or a
 * carton's current label was not printed (a reprint, an address change). Mobile never prints, so each sentence says to print
 * on the web (MOB-LINK: text only, no link). Mobile-only: the web words ("Bấm In nhãn") send the user to a button this app
 * does not have. Another code → `undefined`, the web table goes on.
 */

import { CARTON_PRINT_LABELS } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";

const E = CARTON_PRINT_LABELS.errors;

/** Sentence for a print-related refusal; `undefined` if the code is none of them. */
export function printErrorMessage(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  switch (error.code) {
    case "PACK_PRINT_SET_NOT_PRINTED":
      return E.PACK_PRINT_SET_NOT_PRINTED;
    case "PACK_PRINT_SET_STALE":
      return E.PACK_PRINT_SET_STALE;
    case "LABEL_NOT_PRINTED":
      return E.LABEL_NOT_PRINTED;
    case "LABEL_REPRINT_NEEDED":
      return E.LABEL_REPRINT_NEEDED;
    default:
      return undefined;
  }
}

/** The session changed elsewhere (the set or a label was printed on the web, a carton came or went): load it again. */
export const PRINT_STALE_CODES: ReadonlySet<string> = new Set([
  "PACK_PRINT_SET_NOT_PRINTED",
  "PACK_PRINT_SET_STALE",
  "LABEL_NOT_PRINTED",
  "LABEL_REPRINT_NEEDED",
]);
