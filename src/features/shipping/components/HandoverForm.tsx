import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { ScrollView, View } from "react-native";

import { UI_LABELS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { handoverRefusalOf, shippingErrorMessage } from "../errors";
import { handoverInputSchema } from "../input-schemas";
import { useHandoverLoad } from "../mutations";
import { loadedLabelCodes } from "../selectors";

import { HandoverFields } from "./HandoverFields";
import { useRejectedScans, withoutLoaded } from "./RejectedScans";

import type { HandoverFormInput, HandoverValues, Load } from "../types";

const H = UI_LABELS.shipping.handover;
const L = MOBILE_LABELS.loads;
const FIELDS = [
  "carrierRepresentative",
  "vehiclePlate",
  "driverPhone",
  "signatureRef",
  "note",
] as const;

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
 * their fields, a refused lot is named. Locked while `blockers` is not empty.
 */
export function HandoverForm({ load, blockers }: { load: Load; blockers: string[] }) {
  const mutation = useHandoverLoad();
  const rejected = useRejectedScans(load.loadId);
  const pending = withoutLoaded(rejected.items, loadedLabelCodes(load));
  // The plate is asked only when the load has none (BE `DispatchLoad.handOver`)
  const form = useForm<HandoverFormInput, unknown, HandoverValues>({
    resolver: zodResolver(handoverInputSchema(!load.vehiclePlate)),
    defaultValues: {
      carrierRepresentative: "",
      vehiclePlate: "",
      driverPhone: "",
      signatureRef: "",
      note: "",
    },
  });
  // `isPending` is a render snapshot: two taps in one frame both see false
  const submitting = useRef(false);
  const onValid = async ({ driverName, ...values }: HandoverValues) => {
    if (submitting.current) return;
    submitting.current = true;
    form.clearErrors("root");
    try {
      void driverName; // not in the BE handover body: the driver is saved on the web before signing
      await mutation.mutateAsync({ loadId: load.loadId, version: load.version, values });
      router.back();
    } catch (error: unknown) {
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
    } finally {
      submitting.current = false;
    }
  };
  const root = form.formState.errors.root?.message;

  return (
    <>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-[12px] p-[16px]"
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
          <HandoverFields control={form.control} plateRequired={!load.vehiclePlate} />
        </Card>
        {root ? <Alert lines={[root]} /> : null}
      </ScrollView>
      <BottomActionBar
        primary={{
          label: H.title,
          disabled: blockers.length > 0,
          loading: mutation.isPending,
          onPress: () => void form.handleSubmit(onValid)(),
        }}
        disabledReason={
          blockers.length > 0 ? UI_LABELS.shipping.load.handoverMissing.title : undefined
        }
      />
    </>
  );
}
