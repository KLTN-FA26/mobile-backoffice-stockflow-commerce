import { CameraView, useCameraPermissions } from "expo-camera";
import { X } from "lucide-react-native";
import { useRef, useState } from "react";
import { Dimensions, Modal, View } from "react-native";
import {
  SafeAreaProvider,
  initialWindowMetrics,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { DELIVERY_FILE_TYPES, DELIVERY_LIMITS, PHOTO_LABELS as P } from "@/constants/mobile";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Button, IconButton, Text } from "@/components/ui";

import { PhotoPermissionPrompt } from "./PhotoPermissionPrompt";

import type { LocalFile } from "../types";
import type { Metrics } from "react-native-safe-area-context";

/** Before the native measure (tests, some cold starts): the window, no inset yet — as `CameraScanner`. */
function startingMetrics(): Metrics {
  if (initialWindowMetrics) return initialWindowMetrics;
  const { width, height } = Dimensions.get("window");
  return { frame: { x: 0, y: 0, width, height }, insets: { top: 0, bottom: 0, left: 0, right: 0 } };
}

type Props = {
  /** File name prefix of the photo ("pod", "refusal"…). */
  prefix: string;
  onCapture: (file: LocalFile) => void;
  onClose: () => void;
};

function Body({ prefix, onCapture, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const shoot = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const picture = await camera.current?.takePictureAsync({
        quality: DELIVERY_LIMITS.photoQuality,
      });
      if (picture === undefined) return;
      onCapture({
        uri: picture.uri,
        name: `${prefix}-${Date.now()}.jpg`,
        contentType: DELIVERY_FILE_TYPES.jpeg,
      });
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-bg-base" style={{ paddingBottom: insets.bottom + 8 }}>
      <ScreenHeader
        title={P.cameraTitle}
        right={
          <IconButton
            icon={X}
            accessibilityLabel={P.close}
            onPress={onClose}
            size={40}
            className="rounded-full"
          />
        }
      />
      {/* `null` while the permission loads: a neutral screen, no flash of the prompt. */}
      {permission === null ? null : permission.granted ? (
        <View className="flex-1 gap-[12px] px-[16px]">
          <CameraView ref={camera} style={{ flex: 1 }} facing="back" />
          {failed ? (
            <Text tone="danger" accessibilityRole="alert">
              {P.captureFailed}
            </Text>
          ) : null}
          <Button
            label={P.shutter}
            size="lg"
            className="rounded-full"
            loading={busy}
            onPress={() => void shoot()}
          />
        </View>
      ) : (
        <PhotoPermissionPrompt canAskAgain={permission.canAskAgain} onRequest={requestPermission} />
      )}
    </View>
  );
}

/**
 * Takes one photo (POD, refused carton, evidence, incident) over the whole screen: expo-camera `takePictureAsync`, JPEG at
 * `photoQuality`, kept in the app cache until it is uploaded. Without camera access it asks for it or points to Settings; the
 * picker's "Chọn file" still works. A modal covers the session banner, so it measures its own safe area like `CameraScanner`.
 */
export function PhotoCamera(props: Props) {
  return (
    <Modal visible animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaProvider initialMetrics={startingMetrics()} style={{ flex: 1 }}>
        <Body {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}
