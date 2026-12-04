import { router } from "expo-router";
import { useRef, useState } from "react";

import { MOBILE_LABELS } from "@/constants/mobile";

import { handoverRefusalOf, shippingErrorMessage } from "../errors";
import { handoverInputSchema } from "../input-schemas";
import { useHandoverLoad } from "../mutations";

import type { Load } from "../types";

const L = MOBILE_LABELS.loads;

/**
 * Confirms the handover (BE-2, XUAT4-TICK; web `HandoverDialog.submit`): the load's `version`, the `printId` of the pack that was
 * ticked and the key of every document of it. A refused lot is named; any other refusal is one short sentence (no toast).
 * Backend phải re-check (BR-18; 409 LOAD_DOCUMENTS_NOT_PRINTED / OUTDATED / NOT_CONFIRMED).
 */
export function useHandoverSubmit(load: Load) {
  const sign = useHandoverLoad();
  const [error, setError] = useState<string | null>(null);
  // `isPending` is a render snapshot: two taps in one frame both see false
  const submitting = useRef(false);

  const submit = async (printId: string, confirmedDocuments: string[], note: string) => {
    if (submitting.current) return;
    submitting.current = true;
    setError(null);
    const parsed = handoverInputSchema.safeParse({ printId, confirmedDocuments, note });
    if (!parsed.success) {
      submitting.current = false;
      return;
    }
    try {
      await sign.mutateAsync({ loadId: load.loadId, version: load.version, values: parsed.data });
      router.back();
    } catch (failure: unknown) {
      const refusal = handoverRefusalOf(failure);
      setError(
        refusal?.shipmentCode
          ? L.lotError(refusal.shipmentCode, refusal.message)
          : shippingErrorMessage(failure),
      );
    } finally {
      submitting.current = false;
    }
  };

  return {
    submit: (...args: Parameters<typeof submit>) => void submit(...args),
    error,
    pending: sign.isPending,
  };
}
