import { ScrollView, View } from "react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { ScreenHeader } from "./ScreenHeader";
import { WarehouseSwitcher } from "./WarehouseSwitcher";
import { AppearanceSection } from "./account/AppearanceSection";
import { IdentityCard } from "./account/IdentityCard";
import { ScanCheckSection } from "./account/ScanCheckSection";
import { ScanPrefsCard } from "./account/ScanPrefsCard";
import { SessionInfoCard } from "./account/SessionInfoCard";
import { SignOutButton } from "./account/SignOutButton";

/**
 * The account tab: who is signed in, the preferences that outlive the app (working warehouse,
 * theme, scan sound and vibration), a scan check for the device, the session and the build, and
 * sign out.
 */
export function AccountScreen() {
  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader title={MOBILE_LABELS.account.title} large />
      {/* "handled": with the scan check focused, the clear and camera buttons work on the first tap.
          The keyboard: iOS insets the scroll view by it; Android resizes the window (as on login). */}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="gap-[16px] p-[16px]"
      >
        <IdentityCard />
        <WarehouseSwitcher variant="field" />
        <AppearanceSection />
        <ScanPrefsCard />
        <ScanCheckSection />
        <SessionInfoCard />
        <SignOutButton />
      </ScrollView>
    </View>
  );
}
