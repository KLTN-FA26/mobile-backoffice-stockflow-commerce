import { router, useCanGoBack } from "expo-router";
import { KeyboardAvoidingView, Platform } from "react-native";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  PICK_STATUS,
  UI_LABELS,
} from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useAuthStore, usePermissionChecker } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { cartonCheckAccess } from "../carton-check-lifecycle";
import { useCartonCheckSession } from "../carton-check-queries";
import { useFulfillmentTask } from "../queries";

import { CartonCheckStation } from "./CartonCheckStation";

import type { FulfillmentActor } from "../lifecycle";

const C = UI_LABELS.cartonCheck;

/** `fulfillment/packing/[id]` — check and label one order's cartons (station; web `CartonCheckStation`). */
export function CartonCheckStationScreen({ id }: { id: string }) {
  useHideTabBar();
  const can = usePermissionChecker();
  const actor: FulfillmentActor = {
    can,
    userId: useAuthStore((state) => state.user?.userId ?? null),
  };
  const canRead = can(FULFILLMENT_PACKAGE_PERMISSIONS.read);
  const query = useCartonCheckSession(id, { enabled: canRead });
  const task = useFulfillmentTask(canRead && can(FULFILLMENT_PICK_PERMISSIONS.read) ? id : "");
  const canGoBack = useCanGoBack();
  const session = query.data;
  const access = session ? cartonCheckAccess(session, actor) : null;
  // The pick has to be done first; a staged task waits for the manager's move to dispatch (web)
  const waitingPick =
    !!access?.canStart && !!task.data && task.data.pickStatus !== PICK_STATUS.PICKED;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={C.stationTitle}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.packing.list))}
      />
      {!canRead ? (
        <Card className="mx-[16px] p-[16px]">
          <Text tone="secondary">{UI_LABELS.loadError.noReadTitle}</Text>
        </Card>
      ) : session && access ? (
        <>
          {query.isError ? (
            <Text variant="meta" tone="warning" className="px-[16px]">
              {C.notice.refetchFailed}
            </Text>
          ) : null}
          <CartonCheckStation session={session} access={access} waitingPick={waitingPick} />
        </>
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
