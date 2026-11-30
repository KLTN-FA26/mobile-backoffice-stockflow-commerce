import { useEffect } from "react";

import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";
import { useAuthStore } from "@/lib/auth/auth-store";
import { useAppStore } from "@/lib/store/use-app-store";

import type { ReactNode } from "react";

export type WarehouseGateProps = {
  /** `needsChoice`: signed in without a working warehouse — the routes open the warehouse picker only. */
  children: (needsChoice: boolean) => ReactNode;
};

/**
 * Sends a signed-in user without a working warehouse to the picker (N9). The only warehouse on offer
 * is chosen without asking. UI-only: Backend phải re-check (BR-SEC-002 WarehouseScope).
 */
export function WarehouseGate({ children }: WarehouseGateProps) {
  const { status, choices } = useWorkingWarehouse();
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const setDefaultWarehouse = useAppStore((state) => state.setDefaultWarehouse);
  const onlyChoice = status === "choose" && choices.length === 1 ? choices[0] : undefined;

  useEffect(() => {
    if (onlyChoice && userId !== null) setDefaultWarehouse(userId, onlyChoice.id);
  }, [onlyChoice, userId, setDefaultWarehouse]);

  // Still loading: the app stays in, with its own loading and permission states; the picker opens
  // only once a choice is known to be needed (the only one on offer is taken in the effect above).
  return children((status === "choose" && onlyChoice === undefined) || status === "error");
}
