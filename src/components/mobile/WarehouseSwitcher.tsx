import { ChevronDown, Warehouse } from "lucide-react-native";
import { useState } from "react";
import { Pressable } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";
import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useAuthStore } from "@/lib/auth/auth-store";
import { useAppStore } from "@/lib/store/use-app-store";

import { Card } from "@/components/shared/Card";
import { LoadErrorState } from "@/components/shared/LoadErrorState";
import { SelectSheet } from "@/components/shared/SelectSheet";
import { FieldFrame, Text } from "@/components/ui";

import { SettingsRow } from "./account/SettingsRow";

const W = MOBILE_LABELS.workingWarehouse;
const { account } = MOBILE_LABELS;
const ICON_SIZE = 16;
const CHIP_HEIGHT = 44;

export type WarehouseSwitcherProps = {
  /** `chip`: the pill on a hub header; `field`: the row on the account tab. */
  variant?: "chip" | "field";
};

/**
 * Changes the working warehouse (N9) from a hub header or the account tab. Hidden when there is no
 * list to choose from. Every screen follows, since the warehouse is part of their query keys.
 * UI-only: Backend phải re-check (BR-SEC-002 WarehouseScope).
 */
export function WarehouseSwitcher({ variant = "chip" }: WarehouseSwitcherProps) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  const { status, choices, warehouseId, error, retry } = useWorkingWarehouse();
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const setDefaultWarehouse = useAppStore((state) => state.setDefaultWarehouse);

  if (status === "free") return null;
  const chosen = choices.find((choice) => choice.id === warehouseId);

  const sheet = (
    <SelectSheet
      open={open}
      onOpenChange={setOpen}
      title={W.switchLabel}
      options={choices.map((choice) => ({ value: choice.id, label: choice.label }))}
      value={warehouseId}
      searchable
      onSelect={(next) => {
        if (typeof next === "string" && userId !== null) setDefaultWarehouse(userId, next);
      }}
    />
  );

  if (variant === "chip") {
    if (chosen === undefined) return null;
    return (
      <>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${W.switchLabel}: ${chosen.label}`}
          onPress={() => setOpen(true)}
          style={{ minHeight: CHIP_HEIGHT }}
          className="flex-row items-center gap-[6px] rounded-full bg-bg-surface px-[12px] active:bg-bg-subtle"
        >
          <Warehouse size={ICON_SIZE} color={colors.brand} />
          <Text weight="semibold" mono maxFontSizeMultiplier={1.3}>
            {chosen.code}
          </Text>
          <ChevronDown size={ICON_SIZE} color={colors["ink-tertiary"]} />
        </Pressable>
        {sheet}
      </>
    );
  }

  return (
    <>
      {status === "error" ? (
        <Card className="p-[16px]">
          <FieldFrame label={account.defaultWarehouse}>
            <LoadErrorState
              kind={classifyLoadError(error)}
              traceId={error instanceof ApiError ? error.traceId : undefined}
              onRetry={retry}
            />
          </FieldFrame>
        </Card>
      ) : (
        <SettingsRow
          icon={Warehouse}
          title={account.defaultWarehouse}
          subtitle={chosen?.label ?? account.noWarehouse}
          accessibilityValue={{ text: chosen?.label ?? account.noWarehouse }}
          disabled={status === "pending"}
          onPress={() => setOpen(true)}
        />
      )}
      <Text variant="meta" tone="tertiary" className="px-[4px]">
        {account.defaultWarehouseHint}
      </Text>
      {sheet}
    </>
  );
}
