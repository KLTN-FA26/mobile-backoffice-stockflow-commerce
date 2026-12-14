import { zodResolver } from "@hookform/resolvers/zod";
import { router, useCanGoBack } from "expo-router";
import { useForm, useWatch } from "react-hook-form";

import {
  DELIVERY_LABELS as L,
  DRIVER_TRIP_LABELS,
  DRIVER_TRIP_PERMISSIONS,
  MOBILE_LABELS,
  MOBILE_ROUTES,
} from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { KeyboardScreen } from "@/components/mobile/KeyboardScreen";
import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { incidentInputSchema } from "../input-schemas";
import { canRecordIncident } from "../lifecycle";
import { useRecordIncident } from "../mutations";
import { useDriverTrip } from "../queries";

import { IncidentForm } from "./IncidentForm";
import { IncidentTargetFields } from "./IncidentTargetFields";
import { Section } from "./Section";

import type { DriverTripDetail, IncidentInput } from "../types";

function IncidentBody({ trip, onLeave }: { trip: DriverTripDetail; onLeave: () => void }) {
  const record = useRecordIncident();
  const form = useForm<IncidentInput>({
    resolver: zodResolver(incidentInputSchema),
    defaultValues: { shipmentId: "", type: null, cause: "", packageIds: [], photos: [] },
  });
  const { control, formState, setValue } = form;
  const [shipmentId, type, cause, packageIds, photos] = useWatch({
    control,
    name: ["shipmentId", "type", "cause", "packageIds", "photos"],
  });
  const options = { shouldDirty: true, shouldValidate: formState.isSubmitted };
  const { errors } = formState;
  const submit = form.handleSubmit(({ type, ...rest }) => {
    if (type === null) return;
    record.mutate({ loadId: trip.loadId, version: trip.version, type, ...rest }, { onSuccess: onLeave });
  });

  return (
    <>
      <StationScroll contentContainerClassName="gap-[4px] px-[16px] pt-[8px]" keyboardShouldPersistTaps="handled">
        <Section title={L.incidentTitle}>
          <IncidentTargetFields
            trip={trip}
            shipmentId={shipmentId}
            onShipment={(id) => setValue("shipmentId", id, options)}
            packageIds={packageIds}
            onPackages={(ids) => setValue("packageIds", ids, options)}
            errors={{ shipmentId: errors.shipmentId?.message, packageIds: errors.packageIds?.message }}
          />
          <IncidentForm
            value={{ type, cause, photos }}
            onChange={(next) => {
              setValue("type", next.type, options);
              setValue("cause", next.cause, options);
              setValue("photos", next.photos, options);
            }}
            errors={{
              type: errors.type?.message,
              cause: errors.cause?.message,
              photos: errors.photos?.message,
            }}
          />
        </Section>
      </StationScroll>
      <BottomActionBar
        primary={{
          label: record.isPending ? L.sending : L.submitIncident,
          loading: record.isPending,
          latch: true,
          releaseOn: [formState.submitCount],
          onPress: () => void submit(),
        }}
        secondary={[{ label: MOBILE_LABELS.cancel, variant: "secondary", onPress: onLeave }]}
      />
    </>
  );
}

/**
 * `driver/[id]/incident` — a transport incident on the road, outside a stop's record (docs 09 §4.3 step 9, BR-53): the stop,
 * its cartons, type, cause, photos. Only on a running trip that has left (`canRecordIncident`). Backend phải re-check (BR-53).
 */
export function DriverIncidentScreen({ loadId }: { loadId: string }) {
  useHideTabBar();
  const can = usePermissionChecker();
  const canGoBack = useCanGoBack();
  const canRead = can(DRIVER_TRIP_PERMISSIONS.read);
  const query = useDriverTrip(loadId, { enabled: canRead });
  const trip = query.data;
  const leave = () => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.driverTrips.detail(loadId)));
  const message = (text: string) => (
    <Card className="mx-[16px] p-[16px]">
      <Text>{text}</Text>
    </Card>
  );

  const body = () => {
    if (!canRead) return message(DRIVER_TRIP_LABELS.noRead);
    if (query.isError && trip === undefined)
      return (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      );
    if (trip === undefined) return <DetailSkeleton />;
    // Backend phải re-check (BR-53)
    if (!canRecordIncident(trip, { can }))
      return message(can(DRIVER_TRIP_PERMISSIONS.update) ? L.notes.tripNotRunning : L.notes.noUpdate);
    return <IncidentBody trip={trip} onLeave={leave} />;
  };

  return (
    <KeyboardScreen>
      <ScreenHeader title={L.incidentTitle} onBack={leave} />
      {body()}
    </KeyboardScreen>
  );
}
