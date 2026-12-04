/**
 * Mobile-only (web dropped its carton finder in favour of the LPN combobox, 2026-12): one page of `GET
 * /inventory/stock-packages` — the same top part of each row as `cartonDto`.
 */
import { z } from "zod";

import { cartonDto } from "./schemas";

export const cartonPageDto = z.object({
  items: z.array(cartonDto),
  hasNext: z.boolean().default(false),
});
