import { View } from "react-native";

import { DELIVERY_LABELS as L, INCIDENT_TYPES } from "@/constants/mobile";

import { RadioGroup, Text, Textarea } from "@/components/ui";

import { PhotoPicker } from "./PhotoPicker";

import type { IncidentDraft } from "../types";

type IncidentType = NonNullable<IncidentDraft["type"]>;

export type IncidentFields = Pick<IncidentDraft, "type" | "cause" | "photos">;

export type IncidentFormProps = {
  value: IncidentFields;
  onChange: (value: IncidentFields) => void;
  /** Labels of the cartons the incident covers, shown read only (the delivery form fills them — BR-53). */
  cartonLabels?: readonly string[];
  errors: { type?: string; cause?: string; packageIds?: string; photos?: string };
};

/**
 * A transport incident (docs 09 §4.3 step 9, BR-53): type Mất / Hư / Khác, the cause, up to 5 photos, and the cartons it covers.
 * In the delivery form the cartons are the missing ones and those refused as damaged (pre-filled, not editable); the trip's
 * "Ghi sự cố" screen picks them itself.
 */
export function IncidentForm({ value, onChange, cartonLabels, errors }: IncidentFormProps) {
  return (
    <View className="gap-[16px]">
      {cartonLabels ? (
        <View className="gap-[4px]">
          <Text variant="meta" tone="tertiary">
            {L.incidentCartons}
          </Text>
          <Text mono>{cartonLabels.join(", ")}</Text>
          {errors.packageIds ? (
            <Text variant="meta" tone="danger" accessibilityRole="alert">
              {errors.packageIds}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View className="gap-[4px]">
        <Text weight="semibold">{L.incidentTypeLabel}</Text>
        <RadioGroup<IncidentType | "">
          accessibilityLabel={L.incidentTypeLabel}
          options={INCIDENT_TYPES.map((type) => ({ value: type, label: L.incidentType[type] }))}
          value={value.type ?? ""}
          onValueChange={(type) => onChange({ ...value, type: type === "" ? null : type })}
        />
        {errors.type ? (
          <Text variant="meta" tone="danger" accessibilityRole="alert">
            {errors.type}
          </Text>
        ) : null}
      </View>
      <Textarea
        label={L.incidentCause}
        value={value.cause}
        onChangeText={(cause) => onChange({ ...value, cause })}
        error={errors.cause}
      />
      <PhotoPicker
        label={L.incidentPhotos}
        value={value.photos}
        onChange={(photos) => onChange({ ...value, photos })}
        prefix="incident"
        error={errors.photos}
      />
    </View>
  );
}
