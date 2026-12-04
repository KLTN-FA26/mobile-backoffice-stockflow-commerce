import { router, useCanGoBack } from "expo-router";

import { UI_LABELS } from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { KeyboardScreen } from "@/components/mobile/KeyboardScreen";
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

/**
 * `fulfillment/loads/[id]/handover` — tick the documents of the pack printed on the web, then "Xác nhận bàn giao" (BE-2, XUAT4-TICK;
 * docs 09 §4.2 step 8; web `HandoverDialog`). No scanning, no signing: the paper is signed on site. Locked, with every reason, while
 * anything blocks: no waybill / driver / plate, cartons to reprint, no pack or an out-of-date one ("In bộ chứng từ trên web
 * trước" — text only, MOB-LINK), an order not cleared to leave (BR-04). Open from "Đã đặt xe". Backend phải re-check (BR-18/BR-23/BR-04).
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
    // Only a pack that still matches the load is ticked: an out-of-date one is blocked above (said on the web)
    const pack = load.documentPack?.current ? load.documentPack : null;
    return <HandoverForm load={load} pack={pack} blockers={handoverMissingLines(load)} />;
  };

  return (
    <KeyboardScreen>
      <ScreenHeader
        title={H.title}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.loads.detail(id)))}
      />
      {body()}
    </KeyboardScreen>
  );
}
