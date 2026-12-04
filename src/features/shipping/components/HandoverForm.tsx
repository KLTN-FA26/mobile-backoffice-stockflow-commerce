import { useState } from "react";
import { View } from "react-native";

import { HANDOVER_PACK_LABELS as H } from "@/constants/mobile";

import { formatDateTime } from "@/lib/format";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { StationScroll } from "@/components/mobile/StationScroll";
import { Card } from "@/components/shared";
import { Checkbox, Text, Textarea } from "@/components/ui";

import { documentLabel } from "./pack-document-label";
import { useHandoverSubmit } from "./use-handover-submit";

import type { Load, LoadDocumentPack } from "../types";

function Alert({ lines }: { lines: string[] }) {
  return (
    <View
      accessible
      accessibilityRole="alert"
      className="gap-[4px] rounded-md bg-danger/10 p-[12px]"
    >
      {lines.map((line) => (
        <Text key={line} variant="meta" tone="danger">
          {line}
        </Text>
      ))}
    </View>
  );
}

/**
 * The handover (BE-2, XUAT4-TICK; web `HandoverDialog`): one checkbox per document of the pack that was printed on the web,
 * an optional note, and "Xác nhận bàn giao", enabled when every document is ticked. Nothing is signed or scanned here (the
 * signatures are on paper); `blockers` (no pack, pack out of date, missing driver…) lock it with every line shown — text only,
 * no link (MOB-LINK). Backend phải re-check (409 LOAD_DOCUMENTS_NOT_CONFIRMED and the rest of BR-18).
 */
export function HandoverForm({
  load,
  pack,
  blockers,
}: {
  load: Load;
  pack: LoadDocumentPack | null;
  blockers: string[];
}) {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [note, setNote] = useState("");
  const send = useHandoverSubmit(load);
  const documents = pack?.documents ?? [];
  const allTicked = documents.length > 0 && documents.every((doc) => ticked.has(doc.key));
  const locked = blockers.length > 0 || pack === null || !allTicked;
  const toggle = (key: string, on: boolean) =>
    setTicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  return (
    <>
      <StationScroll
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-[12px] px-[16px] pt-[16px]"
      >
        {blockers.length > 0 ? <Alert lines={blockers} /> : null}
        {pack ? (
          <Card className="gap-[16px] p-[16px]">
            <Text weight="semibold">{H.documents}</Text>
            <Text variant="meta" tone="secondary">
              {H.printedLine(formatDateTime(pack.printedAt), pack.printedByName)}
            </Text>
            {documents.map((doc) => (
              <Checkbox
                key={doc.key}
                label={documentLabel(doc)}
                checked={ticked.has(doc.key)}
                onCheckedChange={(on) => toggle(doc.key, on === true)}
              />
            ))}
            <Textarea label={H.note} value={note} onChangeText={setNote} />
          </Card>
        ) : null}
        {send.error ? <Alert lines={[send.error]} /> : null}
      </StationScroll>
      <BottomActionBar
        primary={{
          label: H.title,
          disabled: locked,
          loading: send.pending,
          onPress: () => (pack ? send.submit(pack.printId, [...ticked], note) : undefined),
        }}
        disabledReason={
          blockers.length === 0 && pack && !allTicked
            ? H.unticked(documents.length - ticked.size)
            : undefined
        }
      />
    </>
  );
}
