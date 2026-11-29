import { router, useCanGoBack } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";

import { PUTAWAY_TRIP_LABELS as T } from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { DetailSkeleton, LoadErrorState } from "@/components/shared";

import { useCurrentTrip, useTrip } from "../trip-queries";

import { TripBody } from "./TripBody";
import { TripStartCard } from "./TripStartCard";

const SCROLL = "gap-[12px] px-[16px] pb-[24px] pt-[8px]";

type TripQuery = ReturnType<typeof useTrip> | ReturnType<typeof useCurrentTrip>;

function Content({ query }: { query: TripQuery }) {
  const refetch = () => void query.refetch();
  if (query.isError && query.data === undefined) {
    const kind = classifyLoadError(query.error);
    return (
      <LoadErrorState
        kind={kind}
        title={kind === "not-found" ? T.errorCopy.notFoundTitle : undefined}
        traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
        onRetry={refetch}
        retrying={query.isRefetching}
      />
    );
  }
  if (query.data === undefined) return <DetailSkeleton />;
  if (query.data === null) {
    return (
      <ScrollView contentContainerClassName={SCROLL}>
        <TripStartCard onStale={refetch} />
      </ScrollView>
    );
  }
  return <TripBody trip={query.data} onStale={refetch} />;
}

function MyTrip() {
  return <Content query={useCurrentTrip()} />;
}

function TripById({ tripId }: { tripId: string }) {
  return <Content query={useTrip(tripId)} />;
}

/**
 * `inbound/putaway/trip` — "Chuyến của tôi" (docs 05 §4.5): my open trip, or open one; `inbound/putaway/trips/[id]` —
 * one trip, for a manager to see or close another worker's abandoned trip (§2). Station: the tab bar hides.
 */
export function PutawayTripScreen({ tripId }: { tripId?: string }) {
  useHideTabBar();
  const canGoBack = useCanGoBack();
  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={T.title}
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.putaway.list))}
      />
      {tripId ? <TripById tripId={tripId} /> : <MyTrip />}
    </KeyboardAvoidingView>
  );
}
