import { zodResolver } from "@hookform/resolvers/zod";
import { router, useCanGoBack } from "expo-router";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { INVENTORY_PERMISSIONS } from "@/constants";
import { INVENTORY_LABELS as L } from "@/constants/inventory";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { useCan } from "@/lib/auth";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { inventoryErrorView } from "../errors";
import { useCreateAdjustment } from "../mutations";
import { adjustmentCreateInput } from "../schemas";

import { AdjustmentFields } from "./AdjustmentFields";

import type { CreateAdjustmentInput } from "../types";

const FIELDS = ["lpn", "direction", "reason", "note"] as const;

/**
 * `warehouse/inventory/adjustments/create` — request one carton's adjustment (web `AdjustmentCreate`): the BE's field
 * errors land on their fields, the rest above the buttons; on success the new adjustment opens.
 * Backend phải re-check (inventory-stock-items:UPDATE, docs 20 BR-04/BR-14).
 */
export function AdjustmentCreateScreen() {
  useHideTabBar();
  const canCreate = useCan(INVENTORY_PERMISSIONS.stockUpdate);
  const canGoBack = useCanGoBack();
  const mutation = useCreateAdjustment();
  const form = useForm<CreateAdjustmentInput>({
    resolver: zodResolver(adjustmentCreateInput),
    mode: "onChange",
    defaultValues: { lpn: "", note: "" },
  });
  // `isPending` is a render snapshot: two submits in one frame both see false (web)
  const submitting = useRef(false);
  const leave = () =>
    canGoBack ? router.back() : router.replace(MOBILE_ROUTES.inventory.adjustments);
  const onValid = async (input: CreateAdjustmentInput) => {
    if (submitting.current) return;
    submitting.current = true;
    form.clearErrors("root");
    try {
      const created = await mutation.mutateAsync(input);
      router.replace(MOBILE_ROUTES.inventory.adjustment(created.adjustmentId));
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        for (const field of FIELDS) {
          const message = error.fieldErrors?.[field];
          if (message) form.setError(field, { type: "server", message });
        }
      }
      form.setError("root", { message: inventoryErrorView(error).detail });
    } finally {
      submitting.current = false;
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader title={L.createAdjustment} onBack={leave} />
      {!canCreate ? (
        <Card className="mx-[16px] gap-[4px] p-[16px]">
          <Text weight="semibold">{L.denied}</Text>
          <Text tone="secondary">{L.deniedDescription}</Text>
        </Card>
      ) : (
        <>
          <ScrollView
            contentContainerClassName="gap-[12px] p-[16px]"
            keyboardShouldPersistTaps="handled"
          >
            <Text variant="meta" tone="secondary">
              {L.approvalPolicy}
            </Text>
            <Card className="gap-[16px] p-[16px]">
              <AdjustmentFields form={form} />
            </Card>
            {form.formState.errors.root ? (
              <View
                accessible
                accessibilityRole="alert"
                className="rounded-md bg-danger/10 px-[12px] py-[8px]"
              >
                <Text variant="meta" tone="danger">
                  {form.formState.errors.root.message}
                </Text>
              </View>
            ) : null}
          </ScrollView>
          <BottomActionBar
            primary={{
              label: L.submitAdjustment,
              loading: mutation.isPending,
              // handleSubmit runs in the press handler: the ref is read outside render
              onPress: () => void form.handleSubmit(onValid)(),
            }}
            secondary={[{ label: MOBILE_LABELS.cancel, variant: "secondary", onPress: leave }]}
          />
        </>
      )}
    </KeyboardAvoidingView>
  );
}
