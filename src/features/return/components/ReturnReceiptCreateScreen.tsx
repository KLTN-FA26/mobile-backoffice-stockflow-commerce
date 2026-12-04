import { zodResolver } from "@hookform/resolvers/zod";
import { router, useCanGoBack } from "expo-router";
import { Controller, useForm, useWatch } from "react-hook-form";
import { View } from "react-native";

import { SHIPMENT_PERMISSIONS } from "@/constants";
import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { useCan } from "@/lib/auth";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { KeyboardScreen } from "@/components/mobile/KeyboardScreen";
import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card } from "@/components/shared";
import { Text, Textarea } from "@/components/ui";

import { returnErrorMessage } from "../errors";
import { createReceiptInputSchema } from "../input-schemas";
import { useCreateReturnReceipt } from "../mutations";

import { ReturnPlaceFields } from "./ReturnPlaceFields";
import { ReturnSourceFields } from "./ReturnSourceFields";

import type { CreateReceiptFormValues } from "../types";

const L = RETURN_RECEIPT_LABELS.createDialog;

/**
 * `inbound/returns/create` — a draft return receipt (docs 03 §4.2 step 9, web `CreateReturnReceiptDialog`):
 * one source, the receiving warehouse and its quarantine area, a note. The BE's refusal shows on the form;
 * on success the new receipt's scan station opens. Backend phải re-check (BR-14 docs 03 §6).
 */
export function ReturnReceiptCreateScreen() {
  useHideTabBar();
  const canGoBack = useCanGoBack();
  const create = useCreateReturnReceipt();
  const form = useForm<CreateReceiptFormValues>({
    resolver: zodResolver(createReceiptInputSchema),
    defaultValues: {
      sourceType: "RMA",
      returnRequestId: "",
      shipmentId: "",
      dispatchOrigin: false,
      warehouseId: "",
      quarantineLocationCode: "",
      note: "",
    },
  });
  const { control, setValue, formState } = form;
  const [sourceType, warehouseId, areaCode, dispatchOrigin] = useWatch({
    control,
    name: ["sourceType", "warehouseId", "quarantineLocationCode", "dispatchOrigin"],
  });
  // WF-05 giao lại: a shipment returned for a reason that is not the carrier's fault goes back to its own dispatch area,
  // so no quarantine area is asked (web `CreateReturnReceiptDialog`).
  const toDispatch = sourceType === "SHIPMENT" && dispatchOrigin;
  const leave = () => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.returns.list));
  const submit = form.handleSubmit((values) =>
    create.mutate(
      {
        returnRequestId: values.sourceType === "RMA" ? values.returnRequestId : undefined,
        shipmentId: values.sourceType === "SHIPMENT" ? values.shipmentId : undefined,
        quarantineLocationCode: toDispatch ? undefined : values.quarantineLocationCode,
        note: values.note,
      },
      { onSuccess: (receipt) => router.replace(MOBILE_ROUTES.returns.detail(receipt.id)) },
    ),
  );

  return (
    <KeyboardScreen>
      <ScreenHeader title={L.title} onBack={leave} />
      <StationScroll
        contentContainerClassName="gap-[12px] px-[16px] pt-[16px]"
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="meta" tone="secondary">
          {L.description}
        </Text>
        <Card className="gap-[16px] p-[16px]">
          <ReturnSourceFields
            control={control}
            setValue={setValue}
            sourceType={sourceType}
            error={formState.errors.returnRequestId?.message}
            canReadShipments={useCan(SHIPMENT_PERMISSIONS.read)}
          />
          <ReturnPlaceFields
            control={control}
            setValue={setValue}
            warehouseId={warehouseId}
            areaCode={areaCode}
            toDispatch={toDispatch}
            errors={formState.errors}
          />
          <Controller
            control={control}
            name="note"
            render={({ field, fieldState }) => (
              <Textarea
                label={L.note}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
              />
            )}
          />
        </Card>
        {create.error ? (
          <View
            accessible
            accessibilityRole="alert"
            className="rounded-md bg-danger/10 px-[12px] py-[8px]"
          >
            <Text variant="meta" tone="danger">
              {returnErrorMessage(create.error)}
            </Text>
          </View>
        ) : null}
      </StationScroll>
      <BottomActionBar
        primary={{
          label: L.submit,
          loading: create.isPending,
          latch: true,
          releaseOn: [formState.submitCount],
          onPress: () => void submit(),
        }}
        secondary={[{ label: MOBILE_LABELS.cancel, variant: "secondary", onPress: leave }]}
      />
    </KeyboardScreen>
  );
}
