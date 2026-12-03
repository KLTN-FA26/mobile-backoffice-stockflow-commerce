import { Controller } from "react-hook-form";

import { UI_LABELS } from "@/constants";

import { Checkbox, Input, Text, Textarea } from "@/components/ui";

import type { HandoverFormInput } from "../types";
import type { Control, FieldPath } from "react-hook-form";

const H = UI_LABELS.shipping.handover;
type TextName = Exclude<FieldPath<HandoverFormInput>, "signed">;

function Field({
  control,
  name,
  label,
  hint,
  multiline = false,
}: {
  control: Control<HandoverFormInput>;
  name: TextName;
  label: string;
  hint?: string;
  multiline?: boolean;
}) {
  const Box = multiline ? Textarea : Input;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Box
          label={label}
          hint={hint}
          value={typeof field.value === "string" ? field.value : ""}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

/**
 * The handover form (web `HandoverDialog`): the driver's name when the load has none (WF4-DRIVER: saved before signing),
 * who signs for the carrier with "Người ký là tài xế" (docs 09 §4.2 step 8), the plate when the load has none, the
 * driver's phone, the paper's number, a note, and "both sides signed" (400 HANDOVER_NOT_SIGNED otherwise).
 */
export function HandoverFields({
  control,
  plateRequired,
  driverMissing,
  signerIsDriver,
}: {
  control: Control<HandoverFormInput>;
  plateRequired: boolean;
  /** The load has no driver name: it is typed here and saved before signing. */
  driverMissing: boolean;
  signerIsDriver: { checked: boolean; onChange: (checked: boolean) => void };
}) {
  return (
    <>
      {driverMissing ? (
        <Field control={control} name="driverName" label={H.driverName} hint={H.driverNameHint} />
      ) : null}
      <Field control={control} name="carrierRepresentative" label={H.representative} />
      <Checkbox
        label={H.signerIsDriver}
        checked={signerIsDriver.checked}
        onCheckedChange={signerIsDriver.onChange}
      />
      {plateRequired ? (
        <Field control={control} name="vehiclePlate" label={H.vehiclePlate} />
      ) : null}
      <Field control={control} name="driverPhone" label={H.driverPhone} />
      <Field
        control={control}
        name="signatureRef"
        label={H.signatureRef}
        hint={H.signatureRefHint}
      />
      <Field control={control} name="note" label={H.note} multiline />
      <Controller
        control={control}
        name="signed"
        render={({ field, fieldState }) => (
          <>
            <Checkbox
              label={H.signedConfirm}
              checked={field.value === true}
              onCheckedChange={field.onChange}
            />
            <Text variant="meta" tone={fieldState.error ? "danger" : "secondary"}>
              {fieldState.error?.message ?? H.signedHint}
            </Text>
          </>
        )}
      />
    </>
  );
}
