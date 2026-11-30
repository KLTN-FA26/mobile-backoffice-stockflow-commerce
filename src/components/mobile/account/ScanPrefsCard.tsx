import { Vibrate, Volume2 } from "lucide-react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useAppStore } from "@/lib/store/use-app-store";

import { Switch } from "@/components/ui";

import { SettingsRow } from "./SettingsRow";

const { account } = MOBILE_LABELS;

/** Scan feedback: the sound and the vibration after each scan, one settings row each. */
export function ScanPrefsCard() {
  const muted = useAppStore((state) => state.muted);
  const setMuted = useAppStore((state) => state.setMuted);
  const hapticsEnabled = useAppStore((state) => state.hapticsEnabled);
  const setHapticsEnabled = useAppStore((state) => state.setHapticsEnabled);

  return (
    <>
      <SettingsRow icon={Volume2}>
        {/* The store keeps "muted"; the switch reads "sound on": the opposite of each other. */}
        <Switch label={account.sound} value={!muted} onValueChange={(on) => setMuted(!on)} />
      </SettingsRow>
      <SettingsRow icon={Vibrate}>
        <Switch label={account.haptics} value={hapticsEnabled} onValueChange={setHapticsEnabled} />
      </SettingsRow>
    </>
  );
}
