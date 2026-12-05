import { X } from "lucide-react-native";
import { Dimensions, Modal, View } from "react-native";
import {
  SafeAreaProvider,
  initialWindowMetrics,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { MOBILE_LABELS } from "@/constants/mobile";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { IconButton } from "@/components/ui";

import type { ReactNode } from "react";
import type { Metrics } from "react-native-safe-area-context";

/** Before the native measure (tests, some cold starts): the window, no inset yet — as `CameraScanner`. */
function startingMetrics(): Metrics {
  if (initialWindowMetrics) return initialWindowMetrics;
  const { width, height } = Dimensions.get("window");
  return { frame: { x: 0, y: 0, width, height }, insets: { top: 0, bottom: 0, left: 0, right: 0 } };
}

function Body({ title, onClose, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-bg-base" style={{ paddingBottom: insets.bottom + 8 }}>
      <ScreenHeader
        title={title}
        right={
          <IconButton
            icon={X}
            accessibilityLabel={MOBILE_LABELS.warehouseMap.exitFullscreen}
            onPress={onClose}
            size={40}
            className="rounded-full"
          />
        }
      />
      <View className="flex-1 gap-[8px] px-[8px]">{children}</View>
    </View>
  );
}

type Props = { title: string; onClose: () => void; children: ReactNode };

/**
 * The plan over the whole screen (mobile only: the card is 320pt tall on a phone). A modal covers the session banner,
 * so it measures its own safe area like `CameraScanner`; Android Back closes it.
 */
export function MapFullscreen(props: Props) {
  return (
    <Modal visible animationType="fade" onRequestClose={props.onClose}>
      <SafeAreaProvider initialMetrics={startingMetrics()} style={{ flex: 1 }}>
        <Body {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}
