import { useState } from "react";
import { View } from "react-native";

import { DELIVERY_LABELS as L } from "@/constants/mobile";

import { SelectField, SelectSheet } from "@/components/shared";

import { cartonLabel } from "../delivery-selectors";
import { useShipmentCartons } from "../queries";

import type { DriverTripDetail } from "../types";

export type IncidentTargetFieldsProps = {
  trip: DriverTripDetail;
  shipmentId: string;
  onShipment: (shipmentId: string) => void;
  packageIds: readonly string[];
  onPackages: (ids: string[]) => void;
  errors: { shipmentId?: string; packageIds?: string };
};

/**
 * Where a loose incident happened (BR-53): the stop (shipment) of this trip, then which of its cartons (`GET …/cartons`). Picking
 * another stop clears the cartons.
 */
export function IncidentTargetFields({
  trip,
  shipmentId,
  onShipment,
  packageIds,
  onPackages,
  errors,
}: IncidentTargetFieldsProps) {
  const [open, setOpen] = useState<"stop" | "cartons" | null>(null);
  const cartons = useShipmentCartons(trip.loadId, shipmentId, { enabled: shipmentId !== "" });
  const stop = trip.stops.find((s) => s.shipmentId === shipmentId);
  const close = (next: boolean) => (next ? undefined : setOpen(null));

  return (
    <View className="gap-[16px]">
      <SelectField
        label={L.incidentStop}
        placeholder={L.choose}
        valueText={stop ? `${stop.shipmentCode}${stop.customerName ? ` · ${stop.customerName}` : ""}` : undefined}
        onPress={() => setOpen("stop")}
        error={errors.shipmentId}
      />
      <SelectField
        label={L.incidentCartons}
        placeholder={L.incidentPickCartons}
        valueText={packageIds.length > 0 ? L.incidentCartonsCount(packageIds.length) : undefined}
        onPress={() => setOpen("cartons")}
        disabled={shipmentId === ""}
        loading={shipmentId !== "" && cartons.isPending}
        error={errors.packageIds}
      />
      <SelectSheet<string>
        open={open === "stop"}
        onOpenChange={close}
        title={L.incidentStop}
        options={trip.stops.map((s) => ({
          value: s.shipmentId,
          label: s.shipmentCode,
          description: s.customerName ?? undefined,
        }))}
        value={shipmentId === "" ? null : shipmentId}
        onSelect={(value) => {
          if (typeof value !== "string" || value === shipmentId) return;
          onShipment(value);
          onPackages([]);
        }}
      />
      <SelectSheet<string>
        open={open === "cartons"}
        onOpenChange={close}
        title={L.incidentCartons}
        multiple
        searchable
        emptyText={L.noCartons}
        options={(cartons.data ?? []).map((c) => ({
          value: c.packageId,
          label: cartonLabel(c),
          description: [c.sku, c.productName].filter(Boolean).join(" · ") || undefined,
        }))}
        value={[...packageIds]}
        onSelect={(value) => onPackages(Array.isArray(value) ? value : [value])}
      />
    </View>
  );
}
