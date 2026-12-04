/**
 * Fixture of the pack of handover documents as BE-2 answers it (`LoadResponse.documentPack`, 04/12/2026): one 02-VT per order,
 * the manifest, one delivery note per shipment, the loading sheet. Mobile never prints it — only reads it to tick.
 */

import type { LoadDocumentPack } from "../types";

export const PRINT_ID = "7f1e0c3a-5b7e-4d0a-9c11-2f6a0b9d1e11";

export function documentPack(patch: Partial<LoadDocumentPack> = {}): LoadDocumentPack {
  return {
    printId: PRINT_ID,
    printedAt: "2026-12-04T03:00:00Z",
    printedByName: "Nhân viên kho",
    current: true,
    documents: [
      { key: "ISSUE_VOUCHER:ord-SO-1-S1", kind: "ISSUE_VOUCHER", refCode: "LD-F001/SO-1" },
      { key: "MANIFEST", kind: "MANIFEST" },
      { key: "DELIVERY_NOTE:shp-SO-1-S1", kind: "DELIVERY_NOTE", refCode: "SO-1-S1" },
      { key: "LOADING_SHEET", kind: "LOADING_SHEET" },
    ],
    ...patch,
  };
}
