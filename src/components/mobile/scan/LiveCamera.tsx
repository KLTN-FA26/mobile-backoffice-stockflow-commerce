import { CameraView } from "expo-camera";
import { useContext, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { useTransientFeedback } from "@/hooks/use-transient-feedback";
import { MOTION_MS } from "@/lib/tokens";

import { ScanFeedbackBanner } from "./ScanFeedbackBanner";
import { ScanViewfinder } from "./ScanViewfinder";
import { createScanDeduper } from "./dedupe";
import { publishScan, subscribeScanFeedback } from "./scan-bus";
import { useViewfinderFilter } from "./use-viewfinder-filter";

import type { ScanFeedback } from "./scan-bus";
import type { ScanMode } from "./use-scan-camera";
import type { BarcodeScanningResult, BarcodeType } from "expo-camera";

export type LiveCameraProps = { requestId: string; mode: ScanMode; onClose: () => void };

/** Code128, Code39, EAN-13/8, UPC-A/E, QR and DataMatrix: what warehouse labels carry. */
const BARCODE_TYPES: BarcodeType[] = [
  "code128",
  "code39",
  "ean13",
  "ean8",
  "upc_a",
  "upc_e",
  "qr",
  "datamatrix",
];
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
 * viewfinder window: a code whose centre is outside it (a neighbour on a crowded sheet) is ignored, silently.
 */
export function LiveCamera({ requestId, mode, onClose }: LiveCameraProps) {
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
  const { onCameraLayout, onWindowLayout, isAimed } = useViewfinderFilter();

  const onBarcodeScanned = (result: BarcodeScanningResult) => {
    const code = result.data.trim();
    if (code === "") return;
    if (!isAimed(result)) return;
    if (mode === "continuous") {
      if (!accept(code)) return;
      setHits((n) => n + 1);
      publishScan(requestId, code);
      return;
    }
    if (delivered.current) return;
    delivered.current = true;
    scanned.current = code;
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
      />
      <ScanViewfinder
        hits={hits}
        torch={torch}
        onToggleTorch={() => setTorch((on) => !on)}
        continuous={mode === "continuous"}
        onWindowLayout={onWindowLayout}
      />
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
