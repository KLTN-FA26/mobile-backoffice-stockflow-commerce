import { useState } from "react";
import { View } from "react-native";

import { DELIVERY_LABELS as L } from "@/constants/mobile";

import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import { cartonCounts, cartonLabel } from "../delivery-selectors";

import { RefusalSheet } from "./RefusalSheet";

import type { CartonDraft, ShipmentCarton } from "../types";
import type { TextTone } from "@/components/ui";

const TONE: Record<CartonDraft["outcome"], TextTone> = {
  RECEIVED: "positive",
  REFUSED: "danger",
  MISSING: "warning",
};

export type CartonOutcomeListProps = {
  cartons: readonly ShipmentCarton[];
  drafts: readonly CartonDraft[];
  /** "Khách từ chối cả lô" (FAILED + REFUSED): every carton stays refused. */
  refusedOnly: boolean;
  onChange: (drafts: CartonDraft[]) => void;
  /** The list's own error (coverage, shape) and each carton's first error, by index. */
  error?: string;
  cartonErrors: readonly (string | undefined)[];
};

function outcomeText(draft: CartonDraft): string {
  const reason = draft.refusalReason ? ` · ${L.refusalReason[draft.refusalReason]}` : "";
  return `${L.outcome[draft.outcome]}${draft.outcome === "REFUSED" ? reason : ""}`;
}

/**
 * Every carton of the stop, "Nhận" by default (docs 09 §4.3 step 4): the counts on top, a card per carton; a tap opens
 * `RefusalSheet` to record it refused (BR-52) or missing. Missing / damaged cartons then need the incident block (BR-53).
 */
export function CartonOutcomeList({
  cartons,
  drafts,
  refusedOnly,
  onChange,
  error,
  cartonErrors,
}: CartonOutcomeListProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const counts = cartonCounts(drafts);
  const carton = cartons.find((c) => c.packageId === editing);
  const draft = drafts.find((d) => d.packageId === editing);

  if (cartons.length === 0) return <Text tone="secondary">{L.noCartons}</Text>;

  return (
    <View className="gap-[8px]">
      <Text variant="meta" tone="secondary">
        {refusedOnly ? L.refusedCartonsHint : L.cartonsHint}
      </Text>
      <Text weight="semibold" mono>
        {L.counts(counts.received, counts.refused, counts.missing)}
      </Text>
      {error ? (
        <Text variant="meta" tone="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {cartons.map((c) => {
        const d = drafts.find((x) => x.packageId === c.packageId);
        const message = cartonErrors[drafts.findIndex((x) => x.packageId === c.packageId)];
        const label = cartonLabel(c);
        return (
          <Card
            key={c.packageId}
            className="gap-[4px] p-[12px]"
            accessibilityLabel={L.carton(label)}
            onPress={() => setEditing(c.packageId)}
          >
            <View className="flex-row items-center justify-between gap-[8px]">
              <Text weight="semibold" mono className="flex-1">
                {label}
              </Text>
              {d ? (
                <Text variant="meta" weight="semibold" tone={TONE[d.outcome]}>
                  {outcomeText(d)}
                </Text>
              ) : null}
            </View>
            {c.sku || c.productName ? (
              <Text variant="meta" tone="tertiary">
                {[c.sku, c.productName].filter(Boolean).join(" · ")}
              </Text>
            ) : null}
            {message ? (
              <Text variant="meta" tone="danger">
                {message}
              </Text>
            ) : null}
          </Card>
        );
      })}
      <RefusalSheet
        open={editing !== null}
        onOpenChange={(open) => (open ? undefined : setEditing(null))}
        label={carton ? cartonLabel(carton) : ""}
        draft={draft}
        refusedOnly={refusedOnly}
        onSave={(next) => {
          onChange(drafts.map((d) => (d.packageId === next.packageId ? next : d)));
          setEditing(null);
        }}
      />
    </View>
  );
}
