import { MOBILE_LABELS } from "@/constants/mobile";

import type { AuthUser } from "./auth-schemas";

/**
 * The roles the mobile app lets in: warehouse staff (owner, 2026-11-30) and, since P4 (owner, 11/12/2026 q1: the driver app is
 * this app), drivers. This is the sign-in door only — what a signed-in user sees inside is decided by permission codes
 * (`useNavVisibility`), never by these names. `/me` sends role codes without Spring's `ROLE_` prefix; one that carries it is
 * read the same. UI-only gate: Backend phải re-check every endpoint by permission, whatever the app lets in.
 */
export const MOBILE_APP_ROLES: readonly string[] = ["WAREHOUSE_STAFF", "DRIVER"];

export function canUseMobileApp(user: Pick<AuthUser, "roles">): boolean {
  return user.roles.some((role) => MOBILE_APP_ROLES.includes(role.replace(/^ROLE_/, "")));
}

/** A sign-in refused for the role: the login form shows its message as it is. */
export class MobileAccessDeniedError extends Error {
  constructor() {
    super(MOBILE_LABELS.login.staffOnly);
    this.name = "MobileAccessDeniedError";
  }
}
