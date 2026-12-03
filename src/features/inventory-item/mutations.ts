/**
 * Mutations hồ sơ hàng tồn. Lưu xong làm mới mọi query hồ sơ hàng tồn (danh sách, gợi ý, detail);
 * màn hình có thể `setQueryData(detail)` bằng item trả về (version mới) để không chờ tải lại.
 * Lỗi do màn hình map (`inventoryItemErrorMessage`) → `showErrorToast: false`.
 */
import { INVENTORY_ITEM_TOAST_MESSAGES } from "@/constants/labels-inventory-item";

import { createMutation } from "@/lib/api/query-factory";

import { saveItemLogistics } from "./api";
import { inventoryItemKeys } from "./queries";

import type { InventoryItem, LogisticsFormValues } from "./types";

// Web labels.ts no longer re-exports this under TOAST_MESSAGES; read it from its own file.
const TOAST = INVENTORY_ITEM_TOAST_MESSAGES;

export const useSaveItemLogistics = createMutation<
  { id: string; version: number; values: LogisticsFormValues },
  InventoryItem
>(saveItemLogistics, {
  invalidate: [inventoryItemKeys.all],
  showErrorToast: false,
  successMessage: TOAST.logisticsSaved,
});
