import { router } from "expo-router";
import { View } from "react-native";

import { PUT_BACK_LABELS as P } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { Button, Text } from "@/components/ui";

import type { PutBackRow } from "../types";

/** Web `PutBackDialog` notes: the map failed (only the source bin), a damaged carton (quarantine), no bin fits (overflow). */
export function PutBackHints({ row, fallback }: { row: PutBackRow; fallback: boolean }) {
  const quarantine = row.quarantine === true;
  const overflow = (row.overflowLocationCodes ?? []).length > 0 && !quarantine;
  return (
    <>
      {fallback ? (
        <Text variant="meta" tone="warning">
          {P.locationsFallback}
        </Text>
      ) : null}
      {quarantine ? (
        <Text variant="meta" tone="secondary">
          {P.quarantineHint}
        </Text>
      ) : null}
      {overflow ? (
        <Text variant="meta" tone="secondary">
          {P.overflowHint}
        </Text>
      ) : null}
    </>
  );
}

/** The line is no longer in the queue (put back already, or another warehouse's): say so and go back to it. */
export function PutBackLineGone() {
  return (
    <View className="gap-[12px] px-[16px]">
      <Text tone="secondary">{MOBILE_LABELS.putBack.lineGone}</Text>
      <Button
        variant="secondary"
        label={MOBILE_LABELS.putBack.backToQueue}
        onPress={() => router.replace(MOBILE_ROUTES.putBacks)}
      />
    </View>
  );
}
