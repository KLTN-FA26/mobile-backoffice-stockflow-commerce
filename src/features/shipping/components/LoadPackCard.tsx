import { HANDOVER_PACK_LABELS as H } from "@/constants/mobile";

import { formatDateTime } from "@/lib/format";

import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import type { Load } from "../types";

/**
 * The pack of handover documents of a booked vehicle, as the web printed it (BE-2): who and when, or the one line to say it is
 * not printed / out of date. Text only — mobile never prints and links nowhere (MOB-LINK).
 */
export function LoadPackCard({ load }: { load: Load }) {
  const pack = load.documentPack;
  return (
    <Card className="gap-[4px] p-[16px]">
      <Text variant="meta" tone="secondary">
        {H.documents}
      </Text>
      {pack ? (
        <>
          <Text>{H.printedLine(formatDateTime(pack.printedAt), pack.printedByName)}</Text>
          {pack.current ? null : (
            <Text variant="meta" tone="warning">
              {H.outdated}
            </Text>
          )}
        </>
      ) : (
        <Text tone="warning">{H.notPrinted}</Text>
      )}
    </Card>
  );
}
