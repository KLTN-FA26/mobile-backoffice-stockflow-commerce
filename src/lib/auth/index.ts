// Public API of auth, as on web (`src/lib/auth/index.ts`): the parts mobile has. Ported feature files
// import `@/lib/auth`, so this barrel keeps them verbatim.
export { assignedScopeOf, canEnterWarehouse, useAssignedWarehouses } from "./assigned-warehouses";
export type { AssignedScope, AssignedWarehouse, AssignedWarehouses } from "./assigned-warehouses";
export { useAuthStore } from "./auth-store";
export type { AuthUser } from "./auth-store";
export { Can, useCan, usePermissionChecker } from "./components/Can";
export {
  PERMISSION_ACTIONS,
  fetchMyPermissions,
  hasPermission,
  isPermissionCode,
  meKeys,
  useMyPermissions,
} from "./me-permissions";
export type { MyPermissions, PermissionAction, PermissionCode } from "./me-permissions";
