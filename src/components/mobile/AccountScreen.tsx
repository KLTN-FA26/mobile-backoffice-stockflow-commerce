import { ScrollView } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";

import { GlassBackground } from "./GlassPane";
import { ScreenHeader } from "./ScreenHeader";
import { WarehouseSwitcher } from "./WarehouseSwitcher";
import { IdentityCard } from "./account/IdentityCard";
import { ScanCheckSection } from "./account/ScanCheckSection";
import { ScanPrefsCard } from "./account/ScanPrefsCard";
import { SessionInfoCard } from "./account/SessionInfoCard";
import { SettingsSection } from "./account/SettingsRow";
import { SignOutButton } from "./account/SignOutButton";

const { account } = MOBILE_LABELS;

/**
 * The account tab: who is signed in, the preferences that outlive the app (working warehouse,
 * scan sound and vibration; the theme is light only), a scan check for the device, the session and
 * the build, and sign out — grouped under titled sections, one card per row (owner, 2026-11-30).
 */
export function AccountScreen() {
  const working = useWorkingWarehouse();

  return (
    <GlassBackground>
      <ScreenHeader title={MOBILE_LABELS.account.title} large />
      {/* "handled": with the scan check focused, the clear and camera buttons work on the first tap.
          The keyboard: iOS insets the scroll view by it; Android resizes the window (as on login). */}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="gap-[16px] p-[16px]"
      >
        <IdentityCard />
        {/* No list to choose from: no warehouse section at all, not an empty one. */}
        {working.status === "free" ? null : (
          <SettingsSection title={account.sections.warehouse}>
            <WarehouseSwitcher variant="field" />
          </SettingsSection>
        )}
        <SettingsSection title={account.sections.scan}>
          <ScanPrefsCard />
          <ScanCheckSection />
        </SettingsSection>
        <SettingsSection title={account.sections.session}>
          <SessionInfoCard />
        </SettingsSection>
        <SignOutButton />
      </ScrollView>
    </GlassBackground>
  );
}
