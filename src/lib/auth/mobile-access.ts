import { MOBILE_LABELS } from "@/constants/mobile";

import type { AuthUser } from "./auth-schemas";

/**
 * The one role the mobile app lets in (owner, 2026-11-30: warehouse staff only). `/me` sends role
 * codes without Spring's `ROLE_` prefix; one that carries it is read the same.
 * UI-only gate: Backend phải re-check every endpoint by permission, whatever the app lets in.
 */
export const MOBILE_APP_ROLE = "WAREHOUSE_STAFF";

export function canUseMobileApp(user: Pick<AuthUser, "roles">): boolean {
  return user.roles.some((role) => role.replace(/^ROLE_/, "") === MOBILE_APP_ROLE);
}

/** A sign-in refused for the role: the login form shows its message as it is. */
export class MobileAccessDeniedError extends Error {
  constructor() {
    super(MOBILE_LABELS.login.staffOnly);
    this.name = "MobileAccessDeniedError";
  }
}
