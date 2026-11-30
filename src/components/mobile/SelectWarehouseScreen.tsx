import { ChevronRight, Warehouse } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";
import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useAuthStore } from "@/lib/auth/auth-store";
import { useAppStore } from "@/lib/store/use-app-store";

import { Card } from "@/components/shared/Card";
import { LoadErrorState } from "@/components/shared/LoadErrorState";
import { StateLayout } from "@/components/shared/StateLayout";
import { Text } from "@/components/ui";

import { ScreenHeader } from "./ScreenHeader";
import { SignOutButton } from "./account/SignOutButton";

import type { WorkingWarehouseChoice } from "@/hooks/use-working-warehouse";

const W = MOBILE_LABELS.workingWarehouse;
const ICON_SIZE = 18;
const CHIP_SIZE = 40;
/** Where the divider starts: after the chip (padding 16 + chip 40 + gap 12). */
const DIVIDER_INSET = 68;

type RowProps = { choice: WorkingWarehouseChoice; last: boolean; onPress: () => void };

function WarehouseRow({ choice, last, onPress }: RowProps) {
  const colors = useThemeColors();
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={choice.label}
        onPress={onPress}
        className="min-h-[64px] flex-row items-center gap-[12px] px-[16px] py-[12px] active:bg-bg-subtle"
      >
        <View
          style={{ width: CHIP_SIZE, height: CHIP_SIZE }}
          className="items-center justify-center rounded-full bg-brand/10"
        >
          <Warehouse size={ICON_SIZE} color={colors.brand} />
        </View>
        <Text weight="semibold" className="flex-1">
          {choice.label}
        </Text>
        <ChevronRight size={ICON_SIZE} color={colors["ink-tertiary"]} />
      </Pressable>
      {last ? null : (
        <View style={{ marginLeft: DIVIDER_INSET }} className="h-px bg-border-default" />
      )}
    </>
  );
}

/**
 * Right after sign-in: the warehouse this shift works in (N9). Choosing one lets the gate open the
 * app; nothing on offer leaves sign out, so nobody is stuck here.
 */
export function SelectWarehouseScreen() {
  const { status, choices, error, retry } = useWorkingWarehouse();
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const setDefaultWarehouse = useAppStore((state) => state.setDefaultWarehouse);

  let body;
  if (status === "error") {
    body = (
      <LoadErrorState
        kind={classifyLoadError(error)}
        traceId={error instanceof ApiError ? error.traceId : undefined}
        onRetry={retry}
      />
    );
  } else if (choices.length === 0) {
    body = (
      <StateLayout icon={Warehouse} title={W.emptyTitle} description={W.emptyDescription}>
        <SignOutButton />
      </StateLayout>
    );
  } else {
    body = (
      <ScrollView contentContainerClassName="gap-[12px] p-[16px]">
        <Text tone="secondary">{W.description}</Text>
        <Card>
          {choices.map((choice, index) => (
            <WarehouseRow
              key={choice.id}
              choice={choice}
              last={index === choices.length - 1}
              // Backend phải re-check (BR-SEC-002 WarehouseScope)
              onPress={() => userId !== null && setDefaultWarehouse(userId, choice.id)}
            />
          ))}
        </Card>
      </ScrollView>
    );
  }

  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader title={W.title} large />
      {body}
    </View>
  );
}
