import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";
import { MOVE_MOBILE_MESSAGES as MM } from "@/constants/mobile/move";
import { MOVE_LABELS as L, MOVE_LIMITS } from "@/constants/move";
import { STOCK_PACKAGE_PERMISSIONS, WAREHOUSE_LOCATION_PERMISSIONS } from "@/constants/permissions";

import { useCan } from "@/lib/auth";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { StationScroll } from "@/components/mobile/StationScroll";
import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { useBinSuggestions, useDestinationCodes } from "../queries";
import { moveInWarehouseInput } from "../schemas";
import { normalizeLocation } from "../selectors";
import { cartonMarks } from "../selectors-mobile";
import { useCartonScan } from "../use-carton-scan";
import { useMoveSubmit } from "../use-move-submit";

import { MoveCartonFinder } from "./MoveCartonFinder";
import { MoveCartonList } from "./MoveCartonList";
import { MoveDestination } from "./MoveDestination";
import { MoveResultCard } from "./MoveResultCard";

import type { MoveCreateInput, ScannedCarton } from "../types";

const EMPTY: MoveCreateInput = { lpns: [], toLocation: "" };
const CHANGED = { shouldDirty: true, shouldValidate: true } as const;
const lpnOf = (carton: ScannedCarton) => carton.lpn;

/**
 * Move whole cartons in one warehouse (station, docs 11 §4.1; web `MoveCreateDialog`): scan cartons, pick the
 * destination, one request for the list. After a move the list empties and the result shows — moves come in runs.
 * Backend phải re-check (docs 11 BR-01/04/05, inventory-stock-items:UPDATE).
 */
export function MoveStation({ warehouseId, prefix }: { warehouseId: string; prefix: string }) {
  const form = useForm<MoveCreateInput>({
    resolver: zodResolver(moveInWarehouseInput(prefix)),
    mode: "onChange",
    defaultValues: EMPTY,
  });
  const toLocation = useWatch({ control: form.control, name: "toLocation" });
  const canLookup = useCan(STOCK_PACKAGE_PERMISSIONS.read);
  const scan = useCartonScan({
    prefix,
    canLookup,
    onChange: (cartons) => form.setValue("lpns", cartons.map(lpnOf), CHANGED),
  });
  const move = useMoveSubmit(form, () => {
    scan.clear();
    form.reset(EMPTY);
  });
  const marks = cartonMarks(scan.cartons, toLocation, move.failure?.lpn);
  const destinations = useDestinationCodes(
    warehouseId,
    useCan(WAREHOUSE_LOCATION_PERMISSIONS.read),
    marks.here,
  );
  const suggestions = useBinSuggestions(scan.cartons.map(lpnOf));
  const value = normalizeLocation(toLocation);
  const pick = (code: string) => form.setValue("toLocation", normalizeLocation(code), CHANGED);
  const alreadyThere =
    marks.alreadyAt.length > 0 ? MM.alreadyThere(marks.alreadyAt.join(", ")) : null;
  const feedback =
    scan.feedback && scan.feedback.tone !== "info"
      ? { tone: scan.feedback.tone, message: scan.feedback.text }
      : null;
  // No BottomActionBar latch: useMoveSubmit's ref already blocks a second send, and a send that fails before React
  // shows `loading` would keep the latch shut. Every lock says why (N7): a carton already there, or no destination committed yet (typed but no Enter)
  const canSubmit = form.formState.isValid && alreadyThere === null && !scan.pending;

  return (
    <>
      <StationScroll
        contentContainerClassName="gap-[12px] px-[16px] pt-[8px]"
        keyboardShouldPersistTaps="handled"
      >
        {move.result ? <MoveResultCard cartons={move.result} /> : null}
        <Card className="gap-[12px] border-2 border-brand p-[16px]">
          <ScanField
            label={L.scan}
            placeholder={L.scan}
            hint={L.scanHelp}
            maxLength={MOVE_LIMITS.lpnLength}
            onSubmit={(lpn) => void scan.scan(lpn)}
            disabled={move.isPending}
            pending={scan.pending}
            feedback={feedback}
          />
          {scan.feedback?.tone === "info" ? (
            <Text variant="meta" tone="secondary">
              {scan.feedback.text}
            </Text>
          ) : null}
        </Card>
        <MoveCartonList
          cartons={scan.cartons}
          flagged={marks.flagged}
          disabled={move.isPending}
          onRemove={scan.remove}
        />
        <MoveDestination
          value={value}
          error={form.formState.errors.toLocation?.message ?? alreadyThere ?? undefined}
          destinations={destinations.codes}
          suggestions={{ ...suggestions, hasCartons: scan.cartons.length > 0 }}
          disabled={move.isPending}
          onPick={pick}
        />
        {move.failure ? (
          <View accessible accessibilityRole="alert" className="rounded-md bg-danger/10 p-[12px]">
            <Text variant="meta" tone="danger">
              {move.failure.detail}
            </Text>
          </View>
        ) : null}
        {canLookup ? (
          <MoveCartonFinder
            prefix={prefix}
            added={marks.inList}
            disabled={move.isPending}
            onAdd={scan.add}
          />
        ) : null}
      </StationScroll>
      <BottomActionBar
        primary={{
          label: L.submit,
          disabled: !canSubmit,
          loading: move.isPending,
          onPress: move.submit,
        }}
        disabledReason={
          alreadyThere ??
          (scan.cartons.length > 0 && value === ""
            ? MOBILE_LABELS.move.destinationRequired
            : undefined)
        }
      />
    </>
  );
}
