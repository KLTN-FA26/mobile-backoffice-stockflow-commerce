import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import { PUTAWAY_LIMITS, PUTAWAY_TRIP_LABELS as T, PUTAWAY_TRIP_STATUS } from "@/constants";
import { MOBILE_ROUTES, PUTAWAY_BIN_SCAN_LABELS as B } from "@/constants/mobile";

import { KeyboardScreen } from "@/components/mobile/KeyboardScreen";
import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { ScanField } from "@/components/mobile/scan/ScanField";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, StatusDot } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { useTrip } from "../trip-queries";
import { stopsWithCartons } from "../trip-selectors";

import { useTripPlace } from "./use-trip-place";

import type { PutawayTrip } from "../types";

const same = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

function BinBody({
  trip,
  code,
  onStale,
}: {
  trip: PutawayTrip;
  code: string;
  onStale: () => void;
}) {
  const place = useTripPlace({
    tripId: trip.id,
    bin: code,
    tripLpns: trip.cartons.map((carton) => carton.lpn),
    onStale,
    // Another bin scanned here: this screen moves to it
    onBin: (next) => router.setParams({ code: next }),
  });
  const cartons = stopsWithCartons(trip).find((stop) => same(stop.locationCode, code))?.cartons;
  const open = trip.status === PUTAWAY_TRIP_STATUS.IN_PROGRESS;

  return (
    <StationScroll contentContainerClassName="gap-[12px] px-[16px] pt-[8px]">
      <Card className="gap-[12px] border-2 border-brand p-[16px]">
        <View className="gap-[2px]">
          <Text variant="meta" tone="tertiary">
            {B.current}
          </Text>
          <Text mono weight="bold" className="text-[24px] leading-[30px]">
            {code}
          </Text>
        </View>
        {open ? (
          <ScanField
            label={B.lpnField.label}
            placeholder={B.lpnField.placeholder}
            hint={B.lpnField.hint}
            maxLength={PUTAWAY_LIMITS.codeMax}
            cameraMode="continuous"
            pending={place.pending}
            onSubmit={place.scan}
            feedback={place.feedback}
          />
        ) : (
          <Text tone="secondary">{T.ended.COMPLETED}</Text>
        )}
      </Card>
      <Card className="gap-[8px] p-[16px]">
        <Text weight="semibold">{B.cartonsHere}</Text>
        {cartons && cartons.length > 0 ? (
          cartons.map((carton) => (
            <View key={carton.lpn} className="gap-[2px] py-[4px]">
              <Text mono numberOfLines={1}>
                {carton.lpn}
              </Text>
              <StatusDot domain="move" status={carton.status} />
            </View>
          ))
        ) : (
          <Text tone="secondary">{B.noCartonsHere}</Text>
        )}
      </Card>
      {open ? null : (
        <Button variant="secondary" label={B.backToTrip} onPress={() => router.back()} />
      )}
    </StationScroll>
  );
}

/**
 * `inbound/putaway/trip-bin?tripId&code` — one bin of a trip on its way (scan by bin, owner 2026-12-06): the bin big on
 * top, a scan input for the cartons going into it, and the cartons the trip assigned to it. Station: the tab bar hides.
 */
export function TripBinScreen({ tripId, code }: { tripId: string; code: string }) {
  useHideTabBar();
  const canGoBack = useCanGoBack();
  const query = useTrip(tripId);
  return (
    <KeyboardScreen>
      <ScreenHeader
        title={B.title(code)}
        titleMono
        onBack={() => (canGoBack ? router.back() : router.replace(MOBILE_ROUTES.putaway.myTrip))}
      />
      {query.data ? (
        <BinBody trip={query.data} code={code} onStale={() => void query.refetch()} />
      ) : (
        <DetailSkeleton />
      )}
    </KeyboardScreen>
  );
}
