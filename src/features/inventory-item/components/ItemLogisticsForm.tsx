import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ScrollView, View } from "react-native";

import { INVENTORY_ITEM_UI_LABELS as L } from "@/constants/labels-inventory-item";
import { MOBILE_LABELS } from "@/constants/mobile";

import { inventoryItemKeys } from "@/lib/references/inventory-item-keys";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { Card } from "@/components/shared";
import { Checkbox, Input, Text } from "@/components/ui";

import { inventoryItemErrorMessage, inventoryItemFieldErrors, isStaleItemError } from "../errors";
import { useSaveItemLogistics } from "../mutations";
import { logisticsFormSchema } from "../schemas";
import { logisticsToForm } from "../selectors";

import type { InventoryItem, LogisticsFormValues } from "../types";

export type ItemLogisticsFormProps = {
  item: InventoryItem;
  /** Fetch the item again; resolves with the fresh one (a stale version reloads the form). */
  onReload: () => Promise<{ data?: InventoryItem }>;
  onDone: () => void;
};

/**
 * Unit of measure (upper case), barcode, rotatable (web `ItemLogisticsForm`). Sends the version it was read at, so a
 * change made elsewhere is refused (409) instead of overwritten: the form then reloads the item and says so. No
 * measures: they belong to the carton spec (BE issue 396, docs 01 BR-03). UI-only — Backend phải re-check.
 */
export function ItemLogisticsForm({ item, onReload, onDone }: ItemLogisticsFormProps) {
  const queryClient = useQueryClient();
  const save = useSaveItemLogistics();
  const [version, setVersion] = useState(item.version);
  const [banner, setBanner] = useState<string | null>(null);
  const form = useForm<LogisticsFormValues>({
    resolver: zodResolver(logisticsFormSchema),
    mode: "onChange",
    defaultValues: logisticsToForm(item.logistics),
  });

  const onValid = (values: LogisticsFormValues) => {
    setBanner(null);
    save.mutate(
      { id: item.id, version, values },
      {
        onSuccess: (next) => {
          queryClient.setQueryData(inventoryItemKeys.detail(item.id), next);
          onDone();
        },
        onError: async (error) => {
          const fields = Object.entries(inventoryItemFieldErrors(error, "logistics"));
          // A field's own error sits under it; anything else above the buttons
          if (fields.length === 0) setBanner(inventoryItemErrorMessage(error, "logistics"));
          for (const [field, message] of fields) {
            form.setError(field as keyof LogisticsFormValues, { type: "server", message });
          }
          if (isStaleItemError(error)) {
            const fresh = (await onReload()).data;
            if (fresh) {
              setVersion(fresh.version);
              form.reset(logisticsToForm(fresh.logistics));
            }
          }
        },
      },
    );
  };

  return (
    <>
      <ScrollView
        contentContainerClassName="gap-[12px] p-[16px]"
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="meta" tone="secondary">
          {L.logisticsDialogDescription}
        </Text>
        <Card className="gap-[16px] p-[16px]">
          <Controller
            control={form.control}
            name="unitOfMeasure"
            render={({ field, fieldState }) => (
              <Input
                label={L.field.unitOfMeasure}
                value={field.value}
                autoCapitalize="characters"
                onChangeText={(value) => field.onChange(value.toUpperCase())}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="barcode"
            render={({ field, fieldState }) => (
              <Input
                label={L.field.barcode}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="rotatable"
            render={({ field }) => (
              <Checkbox
                label={L.field.rotatable}
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
        </Card>
        {banner ? (
          <View
            accessible
            accessibilityRole="alert"
            className="rounded-md bg-danger/10 px-[12px] py-[8px]"
          >
            <Text variant="meta" tone="danger">
              {banner}
            </Text>
          </View>
        ) : null}
      </ScrollView>
      <BottomActionBar
        primary={{
          label: L.saveLogistics,
          loading: save.isPending,
          latch: true,
          releaseOn: [form.formState.submitCount],
          onPress: () => void form.handleSubmit(onValid)(),
        }}
        secondary={[{ label: MOBILE_LABELS.cancel, variant: "secondary", onPress: onDone }]}
      />
    </>
  );
}
