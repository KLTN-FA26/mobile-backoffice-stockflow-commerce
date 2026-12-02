/**
 * Mục 6 (SPEC-0212 §3): input của ô dưới — mã trên nhãn vận chuyển. Chỉ kiểm hình dạng (trống / quá dài); mã đúng hay
 * sai, nhãn cũ hay mới do BE quyết (`LABEL_*`). Mobile-only: web chưa có.
 */

import { z } from "zod";

import { CARTON_PAIR_LABELS, CARTON_PAIR_LIMITS } from "@/constants/mobile";

export const labelCodeInputSchema = z
  .string()
  .trim()
  .min(1, CARTON_PAIR_LABELS.labelRequired)
  .max(CARTON_PAIR_LIMITS.labelCodeMax, CARTON_PAIR_LABELS.labelTooLong);
