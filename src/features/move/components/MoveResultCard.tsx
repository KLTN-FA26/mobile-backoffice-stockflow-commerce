import { MOVE_LABELS as L } from "@/constants/move";

import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import type { MovedCarton } from "../types";

/** The move just made (web `MoveResult`): how many cartons, and where they went. */
export function MoveResultCard({ cartons }: { cartons: readonly MovedCarton[] }) {
  return (
    <Card className="gap-[4px] p-[16px]">
      <Text weight="semibold">{L.resultTitle}</Text>
      <Text tone="secondary">
        {L.resultSummary(cartons.length, cartons[0]?.locationCode ?? L.missing)}
      </Text>
    </Card>
  );
}
