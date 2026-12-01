import { router, useCanGoBack } from "expo-router";
import { KeyboardAvoidingView, Platform } from "react-native";

import { UI_LABELS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { allowedLoadActions, hasLoadAction } from "../lifecycle";
import { loadNoActionReason } from "../load-no-action-reason";
import { useLoad } from "../queries";

import { HandoverForm } from "./HandoverForm";
import { handoverMissingLines } from "./handover-missing";

const H = UI_LABELS.shipping.handover;
const L = MOBILE_LABELS.loads;

/**
 * `fulfillment/loads/[id]/handover` — both sides signed the paper of this truck (docs 09 §4.1 step 5; web
 * `HandoverDialog`). Locked, with every reason, while anything blocks: unscanned parcels (BR-18), no waybill (BR-23), an
 * order not cleared to leave (BR-04), no driver name (entered on the web). Backend phải re-check (BR-18/BR-23/BR-04).
 */
export function LoadHandoverScreen({ id }: { id: string }) {
  useHideTabBar();
  const can = usePermissionChecker();
  const canGoBack = useCanGoBack();
  const query = useLoad(id, { poll: false });
  const load = query.data;

  const body = () => {
    if (query.isError && load === undefined)
      return (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      );
    if (load === undefined) return <DetailSkeleton />;
    const handover = hasLoadAction(allowedLoadActions(load, { can }), "handover");
    if (!handover)
      return (
        <Card className="m-[16px] p-[16px]">
          <Text tone="secondary">{loadNoActionReason(load)}</Text>
        </Card>
      );
    const blockers = handoverMissingLines(load);
    if (!load.driverName) blockers.push(L.driverOnWeb);
    return <HandoverForm load={load} blockers={blockers} />;
  };

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={H.title}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.loads.detail(id)))}
      />
      {body()}
    </KeyboardAvoidingView>
  );
}
