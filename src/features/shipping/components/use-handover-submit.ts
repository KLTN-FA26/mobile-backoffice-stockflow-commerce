import { router } from "expo-router";
import { useRef } from "react";

import { MOBILE_LABELS } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";

import { handoverRefusalOf, shippingErrorMessage } from "../errors";
import { useHandoverLoad, useRecordDriver } from "../mutations";

import type { HandoverValues, HandoverFormInput, Load } from "../types";
import type { UseFormReturn } from "react-hook-form";

const L = MOBILE_LABELS.loads;
const FIELDS = [
  "driverName",
  "carrierRepresentative",
  "vehiclePlate",
  "driverPhone",
  "signatureRef",
  "note",
] as const;

/**
 * Signs the handover (web `HandoverDialog.submit`). BE `HandoverRequest` has no driver name: a load without one gets it
 * first through `PUT loads/{id}/driver`, then the signature goes with the NEW `version`. The BE's field errors land on
 * their fields, a refused lot is named.
 */
export function useHandoverSubmit(
  load: Load,
  form: UseFormReturn<HandoverFormInput, unknown, HandoverValues>,
) {
  const sign = useHandoverLoad();
  const record = useRecordDriver();
  // `isPending` is a render snapshot: two taps in one frame both see false
  const submitting = useRef(false);

  const onError = (error: unknown) => {
    if (error instanceof ApiError)
      for (const field of FIELDS) {
        const message = error.fieldErrors?.[field];
        if (message) form.setError(field, { type: "server", message });
      }
    const refusal = handoverRefusalOf(error);
    form.setError("root", {
      message: refusal?.shipmentCode
        ? L.lotError(refusal.shipmentCode, refusal.message)
        : shippingErrorMessage(error),
    });
  };

  const onValid = async ({ driverName, ...values }: HandoverValues) => {
    if (submitting.current) return;
    submitting.current = true;
    form.clearErrors("root");
    try {
      let version = load.version;
      if (!load.driverName && driverName) {
        // The driver's phone is not sent here: the signature carries it
        const updated = await record.mutateAsync({
          loadId: load.loadId,
          values: { driverName, driverPhone: undefined },
        });
        version = updated.version;
      }
      await sign.mutateAsync({ loadId: load.loadId, version, values });
      router.back();
    } catch (error: unknown) {
      onError(error);
    } finally {
      submitting.current = false;
    }
  };

  return { onValid, pending: sign.isPending || record.isPending };
}
