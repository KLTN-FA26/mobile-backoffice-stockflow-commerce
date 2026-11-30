import { router, useCanGoBack } from "expo-router";
import { KeyboardAvoidingView, Platform } from "react-native";

import { CYCLE_COUNT_LABELS as L } from "@/constants/cycle-count";
import { INVENTORY_LABELS } from "@/constants/inventory";
import { MOBILE_ROUTES } from "@/constants/mobile";
import { CYCLE_COUNT_PERMISSIONS } from "@/constants/permissions";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useCan } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { useCycleCount } from "../cycle-count-queries";

import { CycleCountStation } from "./CycleCountStation";

/**
 * `warehouse/inventory/cycle-counts/[id]` — one sheet as a counting station (web `CycleCountDetail`). For a counter on a
 * blind count the BE answers without the books, the note and the adjustments (docs 20 BR-07).
 */
export function CycleCountStationScreen({ id }: { id: string }) {
  useHideTabBar();
  // Backend phải re-check (CycleCountController: inventory-cycle-counts:VIEW_PAGE + READ)
  const canView = useCan(CYCLE_COUNT_PERMISSIONS.viewPage);
  const canReadSheets = useCan(CYCLE_COUNT_PERMISSIONS.read);
  const canRead = canView && canReadSheets;
  const query = useCycleCount(canRead ? id : "");
  const canGoBack = useCanGoBack();
  const count = query.data;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={count?.countNumber ?? L.title}
        titleMono={count !== undefined}
        onBack={() =>
          canGoBack ? router.back() : router.replace(MOBILE_ROUTES.inventory.cycleCounts)
        }
      />
      {!canRead ? (
        <Card className="mx-[16px] gap-[4px] p-[16px]">
          <Text weight="semibold">{INVENTORY_LABELS.denied}</Text>
          <Text tone="secondary">{INVENTORY_LABELS.deniedDescription}</Text>
        </Card>
      ) : count ? (
        <CycleCountStation count={count} />
      ) : query.isError ? (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : (
        <DetailSkeleton />
      )}
    </KeyboardAvoidingView>
  );
}
