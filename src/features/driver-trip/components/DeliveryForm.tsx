import { View } from "react-native";

import { DELIVERY_LABELS as L, DELIVERY_RESULTS, MOBILE_LABELS } from "@/constants/mobile";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { StationScroll } from "@/components/mobile/StationScroll";
import { RadioGroup, Text } from "@/components/ui";

import { cartonLabel } from "../delivery-selectors";
import { useRecordDelivery } from "../mutations";

import { CartonOutcomeList } from "./CartonOutcomeList";
import { FailureFields } from "./FailureFields";
import { IncidentForm } from "./IncidentForm";
import { PodFields } from "./PodFields";
import { Section } from "./Section";
import { useDeliveryForm } from "./use-delivery-form";

import type { DeliveryDraft, DriverStop, DriverTripDetail, ShipmentCarton } from "../types";

type Result = NonNullable<DeliveryDraft["result"]>;

export type DeliveryFormProps = {
  trip: DriverTripDetail;
  stop: DriverStop;
  cartons: readonly ShipmentCarton[];
  onLeave: () => void;
};

/**
 * The record of one stop (docs 09 §4.3 steps 1–5, 9; BR-50, BR-52, BR-53): Giao đủ (POD + reservation) / Giao có ngoại lệ (every
 * carton, POD, reservation, the incident when cartons are missing or damaged) / Giao thất bại (reason, evidence, note; refused by
 * the customer → every carton refused). "Gửi kết quả" uploads the files then records once; a failure says why and keeps the form
 * (no queue — P5 q3). On success the trip reloads and the stop becomes read only. Backend phải re-check (BR-50, BR-52, BR-53).
 */
export function DeliveryForm({ trip, stop, cartons, onLeave }: DeliveryFormProps) {
  const f = useDeliveryForm(cartons);
  const record = useRecordDelivery();
  const { draft, errors } = f;
  const labelOf = (id: string) => {
    const carton = cartons.find((c) => c.packageId === id);
    return carton ? cartonLabel(carton) : id;
  };
  // On success the trip in the cache has the stop's result: the screen turns read only (DeliveryRecordScreen).
  const submit = f.form.handleSubmit((values) =>
    record.mutate({ loadId: trip.loadId, shipmentId: stop.shipmentId, version: trip.version, draft: values }),
  );

  return (
    <>
      <StationScroll contentContainerClassName="gap-[4px] px-[16px] pt-[8px]" keyboardShouldPersistTaps="handled">
        <Section title={L.resultLabel}>
          <RadioGroup<Result | "">
            accessibilityLabel={L.resultLabel}
            options={DELIVERY_RESULTS.map((value) => ({
              value,
              label: L.result[value],
              description: L.resultHint[value],
            }))}
            value={draft.result ?? ""}
            onValueChange={(value) => (value === "" ? undefined : f.setResult(value))}
          />
          {errors.result ? (
            <Text variant="meta" tone="danger" accessibilityRole="alert">
              {errors.result}
            </Text>
          ) : null}
        </Section>
        {draft.result === "FAILED" ? (
          <Section title={L.result.FAILED}>
            <FailureFields
              reason={draft.failureReason}
              onReason={f.setFailureReason}
              evidence={draft.evidencePhotos}
              onEvidence={f.setEvidence}
              note={draft.failureNote}
              onNote={f.setFailureNote}
              errors={errors}
            />
          </Section>
        ) : null}
        {f.showCartons ? (
          <View className="gap-[8px]">
            <Text accessibilityRole="header" weight="semibold" className="mt-[12px]">
              {draft.result === "FAILED" ? L.refusedCartonsTitle : L.cartonsTitle}
            </Text>
            <CartonOutcomeList
              cartons={cartons}
              drafts={draft.cartons}
              refusedOnly={draft.result === "FAILED"}
              onChange={f.setCartons}
              error={errors.cartons}
              cartonErrors={errors.cartonItems}
            />
          </View>
        ) : null}
        {f.incidentRequired ? (
          <Section title={L.incidentBlock}>
            <Text variant="meta" tone="secondary">
              {L.incidentBlockHint}
            </Text>
            <IncidentForm
              value={draft.incident}
              onChange={f.setIncident}
              cartonLabels={f.incidentCartonIds.map(labelOf)}
              errors={errors.incident}
            />
          </Section>
        ) : null}
        {draft.result !== null && draft.result !== "FAILED" ? (
          <Section title={L.pod}>
            <PodFields
              pod={draft.podPhotos}
              onPod={f.setPod}
              reservation={draft.reservation}
              onReservation={f.setReservation}
              errors={errors}
            />
          </Section>
        ) : null}
      </StationScroll>
      <BottomActionBar
        primary={{
          label: record.isPending ? L.sending : L.submit,
          loading: record.isPending,
          latch: true,
          releaseOn: [f.form.formState.submitCount],
          onPress: () => void submit(),
        }}
        secondary={[{ label: MOBILE_LABELS.cancel, variant: "secondary", onPress: onLeave }]}
      />
    </>
  );
}
