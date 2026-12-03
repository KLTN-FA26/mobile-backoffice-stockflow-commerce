import { useEffect, useRef, useState } from "react";
import { useWatch } from "react-hook-form";

import type { HandoverFormInput, HandoverValues } from "../types";
import type { UseFormReturn } from "react-hook-form";

/**
 * "Người ký là tài xế" of the handover form (web `useSignerIsDriver`; owner 26/11 UX-Q6, docs 09 §4.2 step 8 and BR-18):
 * the carrier's signer is NEVER filled from the driver's name by itself — only ticking the box copies the driver's name
 * across, and the field stays editable. While ticked and the driver's name changes (typed in the form), the signer follows
 * until the user edits it. Unticking clears the copied text only (never what the user typed).
 */
export function useSignerIsDriver(
  form: UseFormReturn<HandoverFormInput, unknown, HandoverValues>,
  /** Driver already on the load (booking / typed on the web); empty → the "Tên tài xế" field of this form. */
  loadDriverName: string | null | undefined,
) {
  const [checked, setChecked] = useState(false);
  const typed = useWatch({ control: form.control, name: "driverName" });
  const driverName = (loadDriverName ?? typed ?? "").trim();
  // Name copied last: tells a signer field still holding the copy from one the user edited
  const copied = useRef("");

  const copy = (name: string) => {
    form.setValue("carrierRepresentative", name, { shouldValidate: true, shouldDirty: true });
    copied.current = name;
  };

  useEffect(() => {
    if (!checked) return;
    const current = form.getValues("carrierRepresentative");
    if (current && current !== copied.current) return; // the user edited it: do not overwrite
    if (driverName !== copied.current) {
      form.setValue("carrierRepresentative", driverName, {
        shouldValidate: true,
        shouldDirty: true,
      });
      copied.current = driverName;
    }
  }, [checked, driverName, form]);

  return {
    checked,
    onChange: (next: boolean) => {
      setChecked(next);
      if (next) {
        copy(driverName);
        return;
      }
      if (form.getValues("carrierRepresentative") === copied.current)
        form.setValue("carrierRepresentative", "", { shouldValidate: true, shouldDirty: true });
      copied.current = "";
    },
  };
}
