/**
 * "Thử quét" input (BE `ScanPreviews.requireCode`): a code of 1–64 characters after trimming, else 400 `VALIDATION_FAILED`.
 * Only the shape is checked here; what the code is (LPN, label, unknown) is the BE's answer. Mobile-only: the web names it
 * `scanCodeInputSchema` in `carton-check-input-schemas.ts` (not merged yet) — move to the synced file when it arrives.
 */

import { z } from "zod";

import { CARTON_PRINT_LABELS, CARTON_PRINT_LIMITS } from "@/constants/mobile";

export const scanCodeInputSchema = z
  .string()
  .trim()
  .min(1, CARTON_PRINT_LABELS.tryScan.required)
  .max(CARTON_PRINT_LIMITS.scanCodeMax, CARTON_PRINT_LABELS.tryScan.tooLong);
