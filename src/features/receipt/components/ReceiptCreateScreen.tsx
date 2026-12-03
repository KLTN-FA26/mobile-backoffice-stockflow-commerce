import { zodResolver } from "@hookform/resolvers/zod";
import { router, useCanGoBack } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";

import { RECEIPT_COUNT_LABELS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { KeyboardScreen } from "@/components/mobile/KeyboardScreen";
import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card } from "@/components/shared";
import { Input, Text, Textarea } from "@/components/ui";

import { productionReceiptCreateInputSchema } from "../count-schemas";
import { receiptErrorMessage } from "../errors";
import { useCreateProductionReceipt } from "../mutations";

import { ProductionOrderSelect } from "./ProductionOrderSelect";

import type { ProductionReceiptCreateInput, ProductionReceiptCreateValues } from "../types";

const L = RECEIPT_COUNT_LABELS.create;

/**
 * `inbound/receipts/create` — a draft receipt for one production order (docs 03 §4.1 step 1, web
 * `CreateProductionReceiptDialog`). The BE's refusal shows on the form, not in a toast; on success the
 * new receipt opens in place of the form. Backend phải re-check (BR-01, BR-15 docs 03 §6).
 */
export function ReceiptCreateScreen() {
  useHideTabBar();
  const canGoBack = useCanGoBack();
  const create = useCreateProductionReceipt();
  const { control, handleSubmit, formState } = useForm<
    ProductionReceiptCreateValues,
    unknown,
    ProductionReceiptCreateInput
  >({
    resolver: zodResolver(productionReceiptCreateInputSchema),
    defaultValues: { productionOrderId: "", deliveryNote: "", note: "" },
  });
  const leave = () => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.receipts.list));
  const submit = handleSubmit((input) =>
    create.mutate(input, {
      onSuccess: (receipt) => router.replace(MOBILE_ROUTES.receipts.detail(receipt.id)),
    }),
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
          <Controller
            control={control}
            name="productionOrderId"
            render={({ field, fieldState }) => (
              <ProductionOrderSelect
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="deliveryNote"
            render={({ field, fieldState }) => (
              <Input
                label={L.deliveryNote}
                placeholder={L.deliveryNotePlaceholder}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
              />
            )}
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
              {receiptErrorMessage(create.error)}
            </Text>
          </View>
        ) : null}
      </StationScroll>
      <BottomActionBar
        primary={{
          label: L.submit,
          loading: create.isPending,
          latch: true,
          // A submit stopped by validation sends nothing: the next submit must be free again.
          releaseOn: [formState.submitCount],
          onPress: () => void submit(),
        }}
        secondary={[{ label: MOBILE_LABELS.cancel, variant: "secondary", onPress: leave }]}
      />
    </KeyboardScreen>
  );
}
