import { useEffect, useRef, useState } from "react";

/**
 * Scan timing for comparing builds on a phone, a dev flag: on only in a build made with `EXPO_PUBLIC_SCAN_TIMING=1`,
 * off in release builds (the variable is not set). Read once, as Expo inlines `process.env.EXPO_PUBLIC_*` at build time.
 */
export const SCAN_TIMING_ENABLED = process.env.EXPO_PUBLIC_SCAN_TIMING === "1";

/** How long the camera took to give a code: from the camera being ready, or from the previous code it gave. */
export type ScanTiming = {
  ms: number;
  from: "ready" | "scan";
  /** Frames in which the camera read codes but none was taken (off the viewfinder, off the screen). */
  skipped: number;
};

/** The last measure outlives the screen: single mode closes on the code it times, the next opening shows it. */
let last: ScanTiming | null = null;

/** Tests only: start from no measure. */
export function forgetScanTiming(): void {
  last = null;
}

/**
 * Measures the camera side of a scan, the part a worker waits for; the server's answer is not in it. Cheap when off:
 * refs only, no re-render.
 */
export function useScanTiming(enabled: boolean) {
  // From the opening until the camera says it is ready (set on mount: render must stay pure).
  const since = useRef<{ at: number; from: ScanTiming["from"] }>({ at: 0, from: "ready" });
  const skipped = useRef(0);
  const [timing, setTiming] = useState<ScanTiming | null>(() => (enabled ? last : null));

  useEffect(() => {
    since.current = { at: Date.now(), from: "ready" };
  }, []);

  return {
    timing,
    onCameraReady: () => {
      since.current = { at: Date.now(), from: "ready" };
      skipped.current = 0;
    },
    onSkippedFrame: () => {
      skipped.current += 1;
    },
    onTaken: () => {
      if (!enabled) return;
      const now = Date.now();
      last = { ms: now - since.current.at, from: since.current.from, skipped: skipped.current };
      since.current = { at: now, from: "scan" };
      skipped.current = 0;
      setTiming(last);
    },
  };
}
