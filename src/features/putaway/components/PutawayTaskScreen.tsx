import { router, useCanGoBack, useLocalSearchParams } from "expo-router";

import { PUTAWAY_DETAIL_LABELS as D, PUTAWAY_LABELS as L } from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";
import { PUTAWAY_MOBILE_LABELS as PM } from "@/constants/mobile/putaway";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { KeyboardScreen } from "@/components/mobile/KeyboardScreen";
import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { DetailSkeleton, LoadErrorState } from "@/components/shared";

import { putawayTaskGate } from "../lifecycle";
import { usePutawayTask } from "../queries";

import { PutawayCartonHero } from "./PutawayCartonHero";
import { PutawayConfirmCard } from "./PutawayConfirmCard";
import { PutawayInfoCard } from "./PutawayInfoCard";
import { PutawayStateCard } from "./PutawayStateCard";
import { PutawaySuggestionList } from "./PutawaySuggestionList";
import { usePutawayConfirm } from "./use-putaway-confirm";

import type { PutawayTask } from "../types";

const SCROLL = "gap-[12px] px-[16px] pt-[8px]";

function ConfirmStation({ task, onStale }: { task: PutawayTask; onStale: () => void }) {
  const confirm = usePutawayConfirm(task, onStale);
  const { bin } = useLocalSearchParams<{ bin?: string }>();
  return (
    <>
      <StationScroll contentContainerClassName={SCROLL} keyboardShouldPersistTaps="handled">
        <PutawayCartonHero task={task} />
        <PutawayConfirmCard task={task} confirm={confirm} lastBin={bin ?? null} />
        <PutawaySuggestionList
          task={task}
          selected={confirm.values.locationCode || null}
          onChoose={confirm.chooseBin}
        />
      </StationScroll>
      <BottomActionBar
        primary={{ label: D.submit, loading: confirm.pending, onPress: confirm.submit }}
      />
    </>
  );
}

function Body({ task, onStale }: { task: PutawayTask; onStale: () => void }) {
  const can = usePermissionChecker();
  // UI-only — Backend phải re-check (warehouse-putaway-tasks:UPDATE, phạm vi kho, BR-09 docs 05 §6)
  const gate = putawayTaskGate(task, can);
  // `key`: another carton (next-carton navigation) starts a fresh form and idempotency key
  if (gate.canConfirm) return <ConfirmStation key={task.id} task={task} onStale={onStale} />;
  return (
    <StationScroll contentContainerClassName={SCROLL}>
      <PutawayStateCard task={task} reason={gate.reason} />
      <PutawayInfoCard task={task} />
      <PutawaySuggestionList task={task} selected={null} />
    </StationScroll>
  );
}

/** `inbound/putaway/[taskId]` — put one carton away (station, docs 05 §4.3–4.4, web `PutawayTaskDetail`). */
export function PutawayTaskScreen({ id }: { id: string }) {
  useHideTabBar();
  const query = usePutawayTask(id);
  const canGoBack = useCanGoBack();
  const task = query.data;

  return (
    <KeyboardScreen>
      <ScreenHeader
        title={task ? PM.detailTitle(task.lpn ?? task.sku) : L.title}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.putaway.list))}
      />
      {task ? (
        <Body task={task} onStale={() => void query.refetch()} />
      ) : query.isError ? (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          title={
            classifyLoadError(query.error) === "not-found" ? L.errorCopy.notFoundTitle : undefined
          }
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : (
        <DetailSkeleton />
      )}
    </KeyboardScreen>
  );
}
