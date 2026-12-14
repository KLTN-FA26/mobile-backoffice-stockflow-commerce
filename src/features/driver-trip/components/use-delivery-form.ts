import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import {
  cartonsForChoice,
  emptyDeliveryDraft,
  incidentPackageIds,
  recordsCartons,
} from "../delivery-selectors";
import { deliveryDraftSchema, incidentRequiredPackageIds } from "../input-schemas";

import type { CartonDraft, DeliveryDraft, ShipmentCarton } from "../types";
import type { IncidentFields } from "./IncidentForm";
import type { FieldError, FieldErrors } from "react-hook-form";

type MaybeError = Pick<FieldError, "message"> & { root?: Pick<FieldError, "message"> };

const msg = (error: MaybeError | undefined) => error?.message ?? error?.root?.message;

/** The first message of a carton (reason, photos, note) — shown on its card. */
function cartonErrors(errors: FieldErrors<DeliveryDraft>, count: number): (string | undefined)[] {
  return Array.from({ length: count }, (_, i) => {
    const e = errors.cartons?.[i];
    return e?.refusalReason?.message ?? e?.photos?.message ?? e?.note?.message;
  });
}

/**
 * The delivery form's state (react-hook-form + `deliveryDraftSchema`, BR-50/52/53). Changing the result, the failure reason or a
 * carton keeps the cartons and the incident's cartons consistent (`cartonsForChoice`, `incidentPackageIds`) in the same update —
 * no effect. Errors show once the driver has tried to send, then follow each change.
 */
export function useDeliveryForm(cartons: readonly ShipmentCarton[]) {
  const form = useForm<DeliveryDraft>({
    resolver: zodResolver(deliveryDraftSchema(cartons.map((c) => c.packageId))),
    defaultValues: emptyDeliveryDraft(cartons),
  });
  const { control, formState, setValue, getValues } = form;
  const [result, podPhotos, reservation, failureReason, failureNote, evidencePhotos, cartonDrafts, incident] =
    useWatch({
      control,
      name: [
        "result",
        "podPhotos",
        "reservation",
        "failureReason",
        "failureNote",
        "evidencePhotos",
        "cartons",
        "incident",
      ],
    });
  const draft: DeliveryDraft = {
    result,
    podPhotos,
    reservation,
    failureReason,
    failureNote,
    evidencePhotos,
    cartons: cartonDrafts,
    incident,
  };
  const options = { shouldDirty: true, shouldValidate: formState.isSubmitted };

  const setCartons = (next: CartonDraft[]) => {
    setValue("cartons", next, options);
    setValue("incident.packageIds", incidentPackageIds(next), options);
  };
  const choose = (choice: Pick<DeliveryDraft, "result" | "failureReason">) => {
    setValue("result", choice.result, options);
    setValue("failureReason", choice.failureReason, options);
    setCartons(cartonsForChoice(getValues("cartons"), choice));
  };

  const { errors } = formState;
  const required = incidentRequiredPackageIds(recordsCartons(draft) ? draft.cartons : []);

  return {
    form,
    draft,
    showCartons: recordsCartons(draft),
    incidentRequired: required.length > 0,
    incidentCartonIds: required,
    setResult: (result: NonNullable<DeliveryDraft["result"]>) =>
      choose({ result, failureReason: getValues("failureReason") }),
    setFailureReason: (reason: NonNullable<DeliveryDraft["failureReason"]>) =>
      choose({ result: getValues("result"), failureReason: reason }),
    setCartons,
    setPod: (files: DeliveryDraft["podPhotos"]) => setValue("podPhotos", files, options),
    setReservation: (text: string) => setValue("reservation", text, options),
    setEvidence: (files: DeliveryDraft["evidencePhotos"]) =>
      setValue("evidencePhotos", files, options),
    setFailureNote: (text: string) => setValue("failureNote", text, options),
    setIncident: (fields: IncidentFields) => {
      setValue("incident.type", fields.type, options);
      setValue("incident.cause", fields.cause, options);
      setValue("incident.photos", fields.photos, options);
    },
    errors: {
      result: errors.result?.message,
      pod: errors.podPhotos?.message,
      reservation: errors.reservation?.message,
      reason: errors.failureReason?.message,
      evidence: errors.evidencePhotos?.message,
      note: errors.failureNote?.message,
      cartons: msg(errors.cartons),
      cartonItems: cartonErrors(errors, draft.cartons.length),
      incident: {
        type: errors.incident?.type?.message,
        cause: errors.incident?.cause?.message,
        packageIds: msg(errors.incident?.packageIds),
        photos: msg(errors.incident?.photos),
      },
    },
  };
}
