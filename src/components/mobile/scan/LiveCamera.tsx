import { CameraView } from "expo-camera";
import { useContext, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { useTransientFeedback } from "@/hooks/use-transient-feedback";
import { MOTION_MS } from "@/lib/tokens";

import { ScanFeedbackBanner } from "./ScanFeedbackBanner";
import { ScanTimingBadge } from "./ScanTimingBadge";
import { ScanViewfinder } from "./ScanViewfinder";
import { createScanDeduper } from "./dedupe";
import { publishScan, subscribeScanFeedback } from "./scan-bus";
import { SCAN_TIMING_ENABLED, useScanTiming } from "./use-scan-timing";
import { useViewfinderFilter } from "./use-viewfinder-filter";

import type { ScanFeedback } from "./scan-bus";
import type { ScanMode } from "./use-scan-camera";
import type { BarcodeScanningResult, BarcodeType } from "expo-camera";

export type LiveCameraProps = {
  requestId: string;
  mode: ScanMode;
  onClose: () => void;
  /** The scan timing over the picture (dev flag `EXPO_PUBLIC_SCAN_TIMING`, off in release). */
  showTiming?: boolean;
};

/**
 * QR and Code 128 only: every label StockFlow prints (bin, LPN, shipping label, pick sheet, waybill) carries a QR and
 * a Code 128 of the same code (docs 03, 06, 08, 09), and no screen reads a product's own barcode (EAN/UPC): picking
 * takes the carton's LPN only (07 BR-10), the stock lookup an exact SKU. Fewer formats, less work per frame.
 */
const BARCODE_TYPES: BarcodeType[] = ["qr", "code128"];
const SCAN_SETTINGS = { barcodeTypes: BARCODE_TYPES };
const OVERLAY_GAP = 16;

/**
 * The station's feedback over a continuous camera, with the station's timing (right fades, wrong
 * stays). The station already played the tone and the vibration when it showed the result.
 */
function useStationFeedback(requestId: string, enabled: boolean): ScanFeedback | null {
  const { feedback, show } = useTransientFeedback();

  useEffect(
    () => (enabled ? subscribeScanFeedback(requestId, show) : undefined),
    [requestId, enabled, show],
  );

  return feedback;
}

/**
 * The camera picture and what it reads. `single`: the first code goes to the scan bus and the
 * screen closes. `continuous`: every code the deduper lets through goes to the scan bus, the screen
 * stays, and the station's feedback shows over the picture. Like a handheld scanner it reads only what is in the
 * viewfinder window: of the codes in a frame, the one nearest the window's centre (`pickAimedCode`); a code centred
 * outside it or off the screen (a neighbour on a crowded sheet) is ignored, silently.
 */
export function LiveCamera({
  requestId,
  mode,
  onClose,
  showTiming = SCAN_TIMING_ENABLED,
}: LiveCameraProps) {
  const insets = useContext(SafeAreaInsetsContext);
  const [accept] = useState(() => createScanDeduper());
  // The camera reports frame after frame until the screen is gone: single mode takes the first.
  const delivered = useRef(false);
  const feedback = useStationFeedback(requestId, mode === "continuous");

  // Single mode hands its code over once the screen is gone, not from inside the camera callback: the field's handler
  // may navigate (the putaway list opens the scanned carton), and doing that while the modal is still the top route
  // left the iOS modal on screen with a dead camera and a close button that did nothing.
  const scanned = useRef<string | null>(null);
  // Single mode lets the green flash show before the screen goes, as a handheld scanner's beep
  const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      clearTimeout(closing.current);
      if (scanned.current !== null) publishScan(requestId, scanned.current);
    },
    [requestId],
  );
  const [hits, setHits] = useState(0);
  const [torch, setTorch] = useState(false);
  const { onCameraLayout, onWindowLayout, pick } = useViewfinderFilter();
  const timer = useScanTiming(showTiming);

  const onBarcodeScanned = (result: BarcodeScanningResult) => {
    const code = pick(result);
    if (code === null) {
      timer.onSkippedFrame();
      return;
    }
    if (mode === "continuous") {
      if (!accept(code)) return;
      timer.onTaken();
      setHits((n) => n + 1);
      publishScan(requestId, code);
      return;
    }
    if (delivered.current) return;
    delivered.current = true;
    scanned.current = code;
    timer.onTaken();
    setHits((n) => n + 1);
    closing.current = setTimeout(onClose, MOTION_MS.standard);
  };

  return (
    <View className="flex-1">
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={SCAN_SETTINGS}
        onBarcodeScanned={onBarcodeScanned}
        enableTorch={torch}
        onLayout={onCameraLayout}
        onCameraReady={timer.onCameraReady}
      />
      <ScanViewfinder
        hits={hits}
        torch={torch}
        onToggleTorch={() => setTorch((on) => !on)}
        continuous={mode === "continuous"}
        onWindowLayout={onWindowLayout}
      />
      {showTiming && timer.timing ? <ScanTimingBadge timing={timer.timing} /> : null}
      {feedback ? (
        <View
          className="absolute inset-x-[16px]"
          style={{ bottom: OVERLAY_GAP + (insets?.bottom ?? 0) }}
        >
          <ScanFeedbackBanner feedback={feedback} />
        </View>
      ) : null}
    </View>
  );
}
