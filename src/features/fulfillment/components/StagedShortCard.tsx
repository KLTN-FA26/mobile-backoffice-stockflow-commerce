import { Card } from "@/components/shared";

import { ShortPickPanel } from "./ShortPickPanel";

import type { ShortPickPanelProps } from "./ShortPickPanel";

/** A line's own short report (web `pickLineAction` "reportShort": a carton already in staging, docs 20 §4.9 step 4). */
export function StagedShortCard(props: ShortPickPanelProps) {
  return (
    <Card className="gap-[12px] border-2 border-brand p-[16px]">
      <ShortPickPanel key={props.line.stagedLocationCode ?? props.line.locationCode} {...props} />
    </Card>
  );
}
