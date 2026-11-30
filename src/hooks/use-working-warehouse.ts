import { MOBILE_LABELS } from "@/constants/mobile";
import { WAREHOUSE_PERMISSIONS } from "@/constants/permissions";

import { useAssignedWarehouses } from "@/lib/auth/assigned-warehouses";
import { useAuthStore } from "@/lib/auth/auth-store";
import { useCan } from "@/lib/auth/components/Can";
import { useWarehouseOptions } from "@/lib/references/warehouse-options";
import { useAppStore } from "@/lib/store/use-app-store";

import type { AssignedWarehouses } from "@/lib/auth/assigned-warehouses";
import type { WarehouseOption } from "@/lib/references/warehouse-options";

/** `code`: the short prefix the header chip shows; `label`: "CODE · Name". */
export type WorkingWarehouseChoice = { id: string; code: string; label: string };

/**
 * - `pending`: the permissions or the warehouse list are still loading.
 * - `error`: the list failed with nothing to show.
 * - `choose`: no warehouse chosen yet, or the stored one is no longer offered (deactivated, unassigned).
 * - `ready`: the stored warehouse is one of the choices.
 * - `free`: nothing to choose from (no assignment, no right to read the list): the app is not held back.
 */
export type WorkingWarehouseStatus = "pending" | "error" | "choose" | "ready" | "free";

export type WorkingWarehouseState = {
  status: WorkingWarehouseStatus;
  choices: WorkingWarehouseChoice[];
  warehouseId: string | null;
  /** `ready` or `free`: the warehouse a list should use is known (`warehouseId`, null = no warehouse). */
  settled: boolean;
  /** The warehouse list's error, for `status: "error"`. */
  error: unknown;
  retry: () => void;
};

type OptionsState = { data: WarehouseOption[] | undefined; isLoading: boolean; isError: boolean };

export type ResolveInput = {
  userId: string | null;
  stored: string | null;
  assigned: AssignedWarehouses & { isLoading: boolean };
  /** `null`: the user may not read the warehouse list (the query never runs). */
  options: OptionsState | null;
};

const labelOf = ({ code, name }: WarehouseOption) =>
  code === "" ? name : MOBILE_LABELS.account.warehouseOption(code, name);

function choicesOf({ assigned, options }: ResolveInput): WorkingWarehouseChoice[] | null {
  const listed = options?.data;
  if (assigned.scope === "restricted") {
    // Assigned warehouses, named from the list when it is there; one the list no longer has is inactive.
    return assigned.warehouses.flatMap(({ id, prefix }) => {
      if (listed === undefined) return [{ id, code: prefix, label: prefix }];
      const found = listed.find((option) => option.warehouseId === id);
      return found ? [{ id, code: found.code || prefix, label: labelOf(found) }] : [];
    });
  }
  if (listed === undefined) return null;
  return listed.map((option) => ({
    id: option.warehouseId,
    code: option.code || option.name,
    label: labelOf(option),
  }));
}

/**
 * The working warehouse (N9): chosen once after sign-in, used by every screen. It never reaches the
 * API as a header (no `X-Warehouse-Id`). Backend phải re-check (BR-SEC-002 WarehouseScope).
 */
export function resolveWorkingWarehouse(
  input: ResolveInput,
): Omit<WorkingWarehouseState, "retry" | "error" | "settled"> {
  const { userId, stored, assigned, options } = input;
  if (userId === null) return { status: "free", choices: [], warehouseId: null };
  if (assigned.isLoading) return { status: "pending", choices: [], warehouseId: null };

  const choices = choicesOf(input);
  if (choices === null) {
    // No list: nothing to choose from, and a stored choice cannot be checked — never filter by it.
    if (options === null) return { status: "free", choices: [], warehouseId: null };
    const status = options.isError && !options.isLoading ? "error" : "pending";
    return { status, choices: [], warehouseId: null };
  }
  if (choices.some((choice) => choice.id === stored)) {
    return { status: "ready", choices, warehouseId: stored };
  }
  return { status: "choose", choices, warehouseId: null };
}

export function useWorkingWarehouse(): WorkingWarehouseState {
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const stored = useAppStore((state) =>
    userId === null ? null : (state.defaultWarehouseByUser[userId] ?? null),
  );
  const assigned = useAssignedWarehouses();
  // UI-only: Backend phải re-check warehouse-warehouses:READ on GET /warehouses.
  const canRead = useCan(WAREHOUSE_PERMISSIONS.read);
  const query = useWarehouseOptions(canRead);
  const options = canRead
    ? { data: query.data, isLoading: query.isLoading, isError: query.isError }
    : null;
  const resolved = resolveWorkingWarehouse({ userId, stored, assigned, options });
  return {
    ...resolved,
    settled: resolved.status === "ready" || resolved.status === "free",
    error: query.error,
    retry: () => void query.refetch({ cancelRefetch: false }),
  };
}

/** The working warehouse id, or null (none chosen, or nobody signed in). The one way screens read it. */
export function useWorkingWarehouseId(): string | null {
  return useWorkingWarehouse().warehouseId;
}
