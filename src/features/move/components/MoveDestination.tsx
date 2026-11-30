import { useState } from "react";

import { MOBILE_LABELS } from "@/constants/mobile";
import { MOVE_LABELS as L, MOVE_LIMITS } from "@/constants/move";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { Card, SelectField, SelectSheet } from "@/components/shared";
import { Text } from "@/components/ui";

import { MoveSuggestions } from "./MoveSuggestions";

import type { MoveSuggestionsProps } from "./MoveSuggestions";

export type MoveDestinationProps = {
  value: string;
  /** zod's error, or the list-wide problem (a carton already there). */
  error: string | undefined;
  destinations: readonly string[];
  suggestions: Omit<MoveSuggestionsProps, "value" | "disabled" | "onChoose">;
  disabled: boolean;
  onPick: (code: string) => void;
};

/**
 * The destination (docs 11 §4.1 step 2; web `DestinationPanel`): scan or type a location, or pick one of the usable
 * locations of the warehouse (`SelectSheet` instead of the web `<datalist>`), or a suggested bin.
 */
export function MoveDestination(props: MoveDestinationProps) {
  const [picking, setPicking] = useState(false);
  const error = props.error ? { tone: "danger" as const, message: props.error } : null;
  return (
    <Card className="gap-[12px] p-[16px]">
      <ScanField
        label={L.toLocation}
        placeholder={L.toLocation}
        maxLength={MOVE_LIMITS.locationLength}
        onSubmit={props.onPick}
        disabled={props.disabled}
        feedback={error}
      />
      {props.destinations.length > 0 ? (
        <>
          <SelectField
            label={MOBILE_LABELS.move.pickDestination}
            valueText={props.value || undefined}
            placeholder={L.toLocationHelp}
            disabled={props.disabled}
            onPress={() => setPicking(true)}
          />
          <SelectSheet
            open={picking}
            onOpenChange={setPicking}
            title={L.toLocation}
            searchable
            options={props.destinations.map((code) => ({ value: code, label: code }))}
            value={props.value || null}
            onSelect={(code) => props.onPick(Array.isArray(code) ? "" : String(code))}
          />
        </>
      ) : (
        <Text
          variant="meta"
          tone="secondary"
        >{`${L.toLocation}: ${props.value || L.missing}`}</Text>
      )}
      <Text weight="semibold">{L.suggestionsTitle}</Text>
      <MoveSuggestions
        {...props.suggestions}
        value={props.value}
        disabled={props.disabled}
        onChoose={props.onPick}
      />
    </Card>
  );
}
