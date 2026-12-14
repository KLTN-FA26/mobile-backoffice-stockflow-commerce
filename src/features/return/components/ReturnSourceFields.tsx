import { useState } from "react";
import { Controller } from "react-hook-form";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";

import { Segmented, SelectField, SelectSheet } from "@/components/shared";

import { receiptCreatableNow } from "../lifecycle";
import { useReceiptSourceReturns, useReturnedShipments } from "../queries";

import type { CreateReceiptFormValues } from "../types";
import type { Control, UseFormSetValue } from "react-hook-form";

const L = RETURN_RECEIPT_LABELS.createDialog;

type Pick = "rma" | "shipment" | null;

export type ReturnSourceFieldsProps = {
  control: Control<CreateReceiptFormValues>;
  setValue: UseFormSetValue<CreateReceiptFormValues>;
  sourceType: CreateReceiptFormValues["sourceType"];
  error?: string;
  /** fulfillment-shipments:READ — without it the RTO choice is hidden (web `ReceiptSourceTypeField`). */
  canReadShipments: boolean;
};

/**
 * Where the goods come back from (docs 03 §4.2 step 9, BR-14): an approved return request (RMA) still
 * waiting for its goods, or a shipment that failed / was delivered with refused cartons (RTO, P7). Exactly one; switching
 * the type clears the other. A shipment brings its warehouse along.
 */
export function ReturnSourceFields({
  control,
  setValue,
  sourceType,
  error,
  canReadShipments,
}: ReturnSourceFieldsProps) {
  const [open, setOpen] = useState<Pick>(null);
  const sources = useReceiptSourceReturns();
  const shipments = useReturnedShipments(canReadShipments);
  const rmaOptions = (sources.data?.items ?? [])
    .filter((row) => receiptCreatableNow(row))
    .map((row) => ({ value: row.id, label: `${row.rmaNumber} · ${row.orderNumber}` }));
  const shipmentOptions = (shipments.data ?? []).map((s) => ({
    value: s.shipmentId,
    // P7: a load delivered with exceptions only brings the cartons the customer refused — say so on the option (as on web)
    label: [
      s.code ?? s.shipmentId,
      s.orderNumber,
      s.status === "DELIVERED_WITH_EXCEPTIONS" ? L.shipmentRefusedSuffix : null,
    ]
      .filter(Boolean)
      .join(" · "),
  }));

  return (
    <>
      <Segmented
        options={[
          { value: "RMA", label: L.sourceRma },
          ...(canReadShipments ? [{ value: "SHIPMENT" as const, label: L.sourceShipment }] : []),
        ]}
        value={sourceType}
        onValueChange={(type) => {
          setValue("sourceType", type);
          setValue("returnRequestId", "");
          setValue("shipmentId", "");
        }}
      />
      {sourceType === "RMA" ? (
        <Controller
          control={control}
          name="returnRequestId"
          render={({ field }) => (
            <>
              <SelectField
                label={L.rma}
                valueText={rmaOptions.find((o) => o.value === field.value)?.label}
                placeholder={L.rmaPlaceholder}
                error={error}
                loading={sources.isPending}
                onPress={() => setOpen("rma")}
              />
              <SelectSheet
                open={open === "rma"}
                onOpenChange={(next) => setOpen(next ? "rma" : null)}
                title={L.rma}
                options={rmaOptions}
                value={field.value || null}
                searchable
                emptyText={L.noSource}
                onSelect={(id) => field.onChange(Array.isArray(id) ? "" : id)}
              />
            </>
          )}
        />
      ) : (
        <Controller
          control={control}
          name="shipmentId"
          render={({ field }) => (
            <>
              <SelectField
                label={L.shipment}
                valueText={shipmentOptions.find((o) => o.value === field.value)?.label}
                placeholder={L.shipmentPlaceholder}
                error={error}
                loading={shipments.isPending}
                onPress={() => setOpen("shipment")}
              />
              <SelectSheet
                open={open === "shipment"}
                onOpenChange={(next) => setOpen(next ? "shipment" : null)}
                title={L.shipment}
                options={shipmentOptions}
                value={field.value || null}
                searchable
                emptyText={L.noSource}
                onSelect={(id) => {
                  const value = Array.isArray(id) ? "" : id;
                  field.onChange(value);
                  // A shipment knows its warehouse: pre-fill the receiving warehouse
                  const picked = shipments.data?.find((s) => s.shipmentId === value);
                  if (picked) setValue("warehouseId", picked.warehouseId);
                  setValue("quarantineLocationCode", "");
                }}
              />
            </>
          )}
        />
      )}
    </>
  );
}
