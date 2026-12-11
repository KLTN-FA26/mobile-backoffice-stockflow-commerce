import { File } from "expo-file-system";
import { Camera, FileText, FolderOpen, X } from "lucide-react-native";
import { useState } from "react";
import { Image, View } from "react-native";

import { DELIVERY_FILE_TYPES, DELIVERY_LIMITS, PHOTO_LABELS as P } from "@/constants/mobile";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { Button, IconButton, Text } from "@/components/ui";

import { PhotoCamera } from "./PhotoCamera";

import type { LocalFile } from "../types";

const THUMB = 72;
const CHIP_ICON = 18;

export type PhotoPickerProps = {
  label: string;
  hint?: string;
  error?: string;
  value: readonly LocalFile[];
  onChange: (files: LocalFile[]) => void;
  /** File name prefix of a new photo ("pod", "refusal"…). */
  prefix: string;
  /** POD takes PDFs too (09 §4.3 step 3); every other photo is an image. */
  allowPdf?: boolean;
};

/** A picked file's type: the one the picker reports, else from its extension (the storage signs the declared type). */
function contentTypeOf(file: File): string {
  if (file.type) return file.type;
  return file.name.toLowerCase().endsWith(".pdf") ? DELIVERY_FILE_TYPES.pdf : DELIVERY_FILE_TYPES.jpeg;
}

function Thumb({ file, index, onRemove }: { file: LocalFile; index: number; onRemove: () => void }) {
  const colors = useThemeColors();
  const name = P.photoName(index + 1);
  return (
    <View
      className="items-center justify-center overflow-hidden rounded-sm bg-bg-muted"
      style={{ width: THUMB, height: THUMB }}
    >
      {file.contentType === DELIVERY_FILE_TYPES.pdf ? (
        <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-bg-surface">
          <FileText size={CHIP_ICON} color={colors["ink-secondary"]} />
        </View>
      ) : (
        <Image source={{ uri: file.uri }} accessibilityLabel={name} style={{ width: THUMB, height: THUMB }} />
      )}
      <View className="absolute right-0 top-0">
        <IconButton icon={X} accessibilityLabel={P.remove(name)} onPress={onRemove} size={32} />
      </View>
    </View>
  );
}

/**
 * 0–5 photos for one slot of a delivery record (POD, evidence, a refused carton, an incident): thumbnails with a remove button,
 * "Chụp ảnh" (expo-camera, `PhotoCamera`) and "Chọn file" (the system file picker of `expo-file-system`, `File.pickFileAsync` —
 * no image-picker module is installed). Nothing is uploaded here: the files upload when the record is sent.
 */
export function PhotoPicker({ label, hint, error, value, onChange, prefix, allowPdf = false }: PhotoPickerProps) {
  const [camera, setCamera] = useState(false);
  const room = DELIVERY_LIMITS.maxFiles - value.length;

  const pick = async () => {
    try {
      const picked = await File.pickFileAsync({
        multipleFiles: true,
        mimeTypes: [...(allowPdf ? DELIVERY_FILE_TYPES.pod : DELIVERY_FILE_TYPES.photo)],
      });
      if (picked.canceled) return;
      const files = picked.result.slice(0, room).map((file) => ({
        uri: file.uri,
        name: file.name,
        contentType: contentTypeOf(file),
      }));
      onChange([...value, ...files]);
    } catch (e: unknown) {
      if (__DEV__) console.warn("Could not pick a file", e);
    }
  };

  return (
    <View className="gap-[8px]">
      <View className="flex-row items-center justify-between gap-[8px]">
        <Text weight="semibold" className="flex-1">
          {label}
        </Text>
        <Text variant="meta" tone="tertiary" mono>
          {P.count(value.length, DELIVERY_LIMITS.maxFiles)}
        </Text>
      </View>
      {value.length > 0 ? (
        <View className="flex-row flex-wrap gap-[8px]">
          {value.map((file, index) => (
            <Thumb
              key={file.uri}
              file={file}
              index={index}
              onRemove={() => onChange(value.filter((f) => f.uri !== file.uri))}
            />
          ))}
        </View>
      ) : null}
      {room > 0 ? (
        <View className="flex-row gap-[8px]">
          <Button
            label={P.take}
            icon={Camera}
            variant="secondary"
            className="flex-1"
            onPress={() => setCamera(true)}
          />
          <Button
            label={P.pick}
            icon={FolderOpen}
            variant="secondary"
            className="flex-1"
            onPress={() => void pick()}
          />
        </View>
      ) : null}
      {error ? (
        <Text variant="meta" tone="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="meta" tone="tertiary">
          {hint}
        </Text>
      ) : null}
      {camera ? (
        <PhotoCamera
          prefix={prefix}
          onCapture={(file) => onChange([...value, file])}
          onClose={() => setCamera(false)}
        />
      ) : null}
    </View>
  );
}
