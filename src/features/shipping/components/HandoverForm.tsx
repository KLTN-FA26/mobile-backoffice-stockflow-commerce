import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { View } from "react-native";

import { UI_LABELS } from "@/constants";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { StationScroll } from "@/components/mobile/StationScroll";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { handoverInputSchema } from "../input-schemas";
import { loadedLabelCodes } from "../selectors";

import { HandoverFields } from "./HandoverFields";
import { useRejectedScans, withoutLoaded } from "./RejectedScans";
import { useHandoverSubmit } from "./use-handover-submit";
import { useSignerIsDriver } from "./use-signer-is-driver";

import type { HandoverFormInput, HandoverValues, Load } from "../types";

const H = UI_LABELS.shipping.handover;

function Alert({ lines }: { lines: string[] }) {
  return (
    <View
      accessible
      accessibilityRole="alert"
      className="gap-[4px] rounded-md bg-danger/10 p-[12px]"
    >
      {lines.map((line) => (
        <Text key={line} variant="meta" tone="danger">
          {line}
        </Text>
      ))}
    </View>
  );
}

/**
 * The handover form: `version` goes with it (409 OPTIMISTIC_LOCK if the load changed), the BE's field errors land on
 * their fields, a refused lot is named. Locked while `blockers` is not empty. A load without a driver name asks for it
 * here (WF4-DRIVER: saved before signing); "Người ký là tài xế" copies the driver's name to the signer.
 */
export function HandoverForm({ load, blockers }: { load: Load; blockers: string[] }) {
  const rejected = useRejectedScans(load.loadId);
  const pending = withoutLoaded(rejected.items, loadedLabelCodes(load));
  // The plate and the driver are asked only when the load has none (BE `DispatchLoad.handOver`, `LOAD_DRIVER_MISSING`)
  const driverMissing = !load.driverName;
  const form = useForm<HandoverFormInput, unknown, HandoverValues>({
    resolver: zodResolver(handoverInputSchema(!load.vehiclePlate, driverMissing)),
    defaultValues: {
      // NOT filled from the driver's name (docs 09 §4.2 step 8): only "Người ký là tài xế" copies it
      carrierRepresentative: "",
      driverName: "",
      vehiclePlate: "",
      driverPhone: "",
      signatureRef: "",
      note: "",
    },
  });
  const signerIsDriver = useSignerIsDriver(form, load.driverName);
  const submit = useHandoverSubmit(load, form);
  const root = form.formState.errors.root?.message;

  return (
    <>
      <StationScroll
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-[12px] px-[16px] pt-[16px]"
      >
        <Text variant="meta" tone="secondary">
          {H.description}
        </Text>
        {blockers.length > 0 ? (
          <Alert lines={[UI_LABELS.shipping.load.handoverMissing.title, ...blockers]} />
        ) : null}
        {pending.length > 0 ? (
          <Alert
            lines={[`${H.rejectedPending} ${pending.map((item) => item.packageCode).join(", ")}`]}
          />
        ) : null}
        <Card className="gap-[16px] p-[16px]">
          <HandoverFields
            control={form.control}
            plateRequired={!load.vehiclePlate}
            driverMissing={driverMissing}
            signerIsDriver={signerIsDriver}
          />
        </Card>
        {root ? <Alert lines={[root]} /> : null}
      </StationScroll>
      <BottomActionBar
        primary={{
          label: H.title,
          disabled: blockers.length > 0,
          loading: submit.pending,
          onPress: () => void form.handleSubmit(submit.onValid)(),
        }}
        disabledReason={
          blockers.length > 0 ? UI_LABELS.shipping.load.handoverMissing.title : undefined
        }
      />
    </>
  );
}
