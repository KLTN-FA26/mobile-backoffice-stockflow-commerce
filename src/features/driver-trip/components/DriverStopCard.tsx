import { MapPin, Phone } from "lucide-react-native";
import { Linking, View } from "react-native";

import { DRIVER_TRIP_LABELS as L } from "@/constants/mobile/driver-trip";

import { formatDateTime } from "@/lib/format";

import { Card, StatusDot } from "@/components/shared";
import { Button, IconButton, Text } from "@/components/ui";

import { stopCallUrl, stopMapUrl } from "../selectors";

import type { DriverStop } from "../types";
import type { ReactNode } from "react";

/** Hands a link to the phone (maps, dialler); a phone that cannot open it just does nothing. */
const open = (url: string) => void Linking.openURL(url).catch(() => undefined);

function LinkRow({ label, value, action }: { label: string; value: string; action?: ReactNode }) {
  return (
    <View className="flex-row items-center gap-[8px]">
      <View className="min-w-0 flex-1">
        <Text variant="meta" tone="tertiary">
          {label}
        </Text>
        <Text>{value}</Text>
      </View>
      {action}
    </View>
  );
}

export type DriverStopCardProps = {
  stop: DriverStop;
  /** "Đã tới nơi" for this stop, when the driver may press it now (`canArriveAtStop`). */
  arrive?: { onPress: () => void; loading: boolean; disabled: boolean };
  /** Room for what comes after arriving (P5: "Ghi kết quả" — the delivery result and POD). */
  footer?: ReactNode;
};

/**
 * One stop of my trip = one shipment (docs 09 §4.5): code + shipment status, order, customer, delivery address (tap: maps),
 * receiver (tap: call), cartons by SKU (no prices — 09 §2), when I arrived, and "Đã tới nơi" once (BR-51, no redelivery on site).
 */
export function DriverStopCard({ stop, arrive, footer }: DriverStopCardProps) {
  const mapUrl = stopMapUrl(stop);
  const callUrl = stopCallUrl(stop);
  const receiver = [stop.receiverName, stop.receiverPhone].filter(Boolean).join(" · ");
  return (
    <Card className="gap-[12px] p-[16px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text weight="semibold" mono className="flex-1">
          {stop.shipmentCode}
        </Text>
        <StatusDot domain="shipment" status={stop.status} />
      </View>
      <Text variant="meta" tone="secondary">
        {[stop.orderNumber ? `${L.order} ${stop.orderNumber}` : null, L.cartons(stop.cartonCount)]
          .filter(Boolean)
          .join(" · ")}
      </Text>
      {stop.customerName ? <LinkRow label={L.customer} value={stop.customerName} /> : null}
      {stop.deliveryAddress ? (
        <LinkRow
          label={L.address}
          value={stop.deliveryAddress}
          action={
            mapUrl ? (
              <IconButton
                icon={MapPin}
                variant="outline"
                accessibilityLabel={L.openMap(stop.deliveryAddress)}
                onPress={() => open(mapUrl)}
              />
            ) : undefined
          }
        />
      ) : null}
      {receiver ? (
        <LinkRow
          label={L.receiver}
          value={receiver}
          action={
            callUrl ? (
              <IconButton
                icon={Phone}
                variant="outline"
                accessibilityLabel={L.call(stop.receiverName || receiver)}
                onPress={() => open(callUrl)}
              />
            ) : undefined
          }
        />
      ) : null}
      {stop.lines.length > 0 ? (
        <View className="gap-[4px]">
          <Text variant="meta" tone="tertiary">
            {L.goods}
          </Text>
          {stop.lines.map((line) => (
            <View key={line.sku} className="flex-row justify-between gap-[8px]">
              <Text variant="meta" className="flex-1">
                {L.line(line.sku, line.productName)}
              </Text>
              <Text variant="meta" mono>
                {L.cartons(line.cartons)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {stop.arrivedAt ? (
        <Text variant="meta" tone="positive">
          {L.arrivedAt(formatDateTime(stop.arrivedAt))}
        </Text>
      ) : null}
      {arrive ? (
        <Button
          label={L.actions.arrive}
          variant="secondary"
          className="rounded-full"
          onPress={arrive.onPress}
          loading={arrive.loading}
          disabled={arrive.disabled}
        />
      ) : null}
      {footer}
    </Card>
  );
}
