/**
 * Trạng thái chuyến xe mà BE thêm ở P2/P4 (docs 09 §5.2, XR-2: `Assigned` thay `Vehicle Booked`, `Completed` sau "Về kho" — BR-55)
 * nhưng `LOAD_STATUSES` verbatim của web `origin/develop` chưa có (web thêm ở nhánh `feat/trip-assignment`). Danh sách chuyến
 * chỉ xem của kho nhận và lọc được hai trạng thái này; bỏ hằng này khi web vào develop và `pnpm sync:pull src/constants/statuses.ts`.
 */
export const LOAD_STATUSES_AHEAD_OF_WEB = ["ASSIGNED", "COMPLETED"] as const;
