import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigation, usePreventRemove } from "expo-router";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { View } from "react-native";

import { RECEIPT_COUNT_LABELS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { StationScroll } from "@/components/mobile/StationScroll";
import { ConfirmSheet } from "@/components/shared";
import { Text } from "@/components/ui";

import { receiptCountInputSchema } from "../count-schemas";
import { countFieldErrors, toLinesRequest } from "../count-selectors";
import { receiptErrorMessage } from "../errors";
import { useReplaceReceiptLines } from "../mutations";

import { CountRowCard } from "./CountRowCard";

import type { CountRow, ReceiptCountFormValues } from "../types";
import type { AreaOption } from "@/lib/references/warehouse-layout";
import type { ReactNode } from "react";

const C = RECEIPT_COUNT_LABELS.count;

type LeaveAction = Parameters<
  NonNullable<Parameters<typeof usePreventRemove>[1]>
>[0]["data"]["action"];

export type ReceiptCountFormProps = {
  receiptId: string;
  rows: CountRow[];
  areas: readonly AreaOption[];
  lot: string;
  /** Notices about the receiving areas (no permission, load error, none in the warehouse). */
  notice?: ReactNode;
  /** Leaves the form: after saving, or when the user drops the changes. */
  onDone: () => void;
};

/**
 * The carton count (docs 03 §4.1 steps 2–5): one card per production order line, validated by the
 * web's input schema (BR-02, BR-09, BR-12); saving replaces the whole count, and the BE's field errors
 * land on the line they are about. Leaving with changes asks first. Backend phải re-check (BR-02, BR-13).
 */
export function ReceiptCountForm({
  receiptId,
  rows,
  areas,
  lot,
  notice,
  onDone,
}: ReceiptCountFormProps) {
  const { control, handleSubmit, setError, formState } = useForm<ReceiptCountFormValues>({
    resolver: zodResolver(receiptCountInputSchema),
    defaultValues: { rows },
  });
  const save = useReplaceReceiptLines();
  const navigation = useNavigation();
  // The navigation the user tried while the count had changes: run it once they drop them.
  const [asked, setAsked] = useState<LeaveAction | null>(null);
  // Set once leaving is decided (saved, or changes dropped); the effect runs it after the guard lifts.
  const [exit, setExit] = useState<(() => void) | null>(null);
  // Read during render: react-hook-form only tracks the formState fields a render reads.
  const { isDirty, errors, submitCount } = formState;
  // Every way out — header back, swipe, Android back, "Huỷ" — passes here (Review Focus 3).
  usePreventRemove(isDirty && exit === null, ({ data }) => setAsked(data.action));
  useEffect(() => exit?.(), [exit]);
  const formError = errors.rows?.message ?? errors.rows?.root?.message;
  const fieldErrors = countFieldErrors(save.error, []).length;

  const submit = handleSubmit((values) => {
    const { body, rowOf } = toLinesRequest(values.rows as CountRow[]);
    save.mutate(
      { receiptId, body },
      {
        onSuccess: () => setExit(() => onDone),
        onError: (error) => {
          for (const { row, field, message } of countFieldErrors(error, rowOf)) {
            setError(`rows.${row}.${field}`, { message });
          }
        },
      },
    );
  });

  return (
    <>
      <StationScroll
        contentContainerClassName="gap-[12px] px-[16px] pt-[16px]"
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="meta" tone="secondary">
          {C.description}
        </Text>
        {notice}
        {rows.map((row, index) => (
          <CountRowCard
            key={row.productionOrderLineId}
            index={index}
            control={control}
            areas={areas}
            lot={lot}
          />
        ))}
        {formError || (save.error && fieldErrors === 0) ? (
          <View
            accessible
            accessibilityRole="alert"
            className="rounded-md bg-danger/10 px-[12px] py-[8px]"
          >
            <Text variant="meta" tone="danger">
              {formError ?? receiptErrorMessage(save.error)}
            </Text>
          </View>
        ) : null}
      </StationScroll>
      <BottomActionBar
        primary={{
          label: C.save,
          loading: save.isPending,
          latch: true,
          // A submit stopped by validation sends nothing: the next submit must be free again.
          releaseOn: [submitCount],
          onPress: () => void submit(),
        }}
        secondary={[
          {
            label: MOBILE_LABELS.cancel,
            variant: "secondary",
            onPress: onDone,
          },
        ]}
      />
      <ConfirmSheet
        open={asked !== null}
        onOpenChange={(open) => (open ? undefined : setAsked(null))}
        title={C.discard}
        description={C.dirtyBlocksConfirm}
        confirmLabel={C.discard}
        onConfirm={() => {
          const action = asked;
          if (action !== null) setExit(() => () => navigation.dispatch(action));
        }}
      />
    </>
  );
}
