import { useEffect, useRef, useState } from "react";

import { logisticsToForm } from "../selectors";

import type { InventoryItem, LogisticsFormValues } from "../types";
import type { UseFormReturn } from "react-hook-form";

/**
 * The version the form's values belong to (web `useItemSubmitHandlers`): a newer version arriving (background refetch)
 * is taken, and the form reset to it, while the form is untouched; mid-edit the user's values stay and `outdated` is
 * true (a save gets 409 and reloads). `adopt` takes a freshly reloaded item at once.
 */
export function useLogisticsVersion(item: InventoryItem, form: UseFormReturn<LogisticsFormValues>) {
  const [version, setVersion] = useState(item.version);
  const { isDirty } = form.formState;
  // Adjusted while rendering from the prop (no setState in an effect)
  if (item.version !== version && !isDirty) setVersion(item.version);
  const resetVersion = useRef(item.version);
  const { reset } = form;
  useEffect(() => {
    if (resetVersion.current === version) return;
    resetVersion.current = version;
    reset(logisticsToForm(item.logistics));
  }, [version, item, reset]);

  return {
    version,
    outdated: item.version !== version,
    adopt: (fresh: InventoryItem) => {
      resetVersion.current = fresh.version;
      setVersion(fresh.version);
      reset(logisticsToForm(fresh.logistics));
    },
  };
}
