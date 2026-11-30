import { router } from "expo-router";

import { MOBILE_ROUTES } from "@/constants/mobile";

import { LoginScreen } from "@/components/mobile/LoginScreen";

export default function LoginRoute() {
  // Home decides where a signed-in user starts (Expo Router's sign-in pattern).
  return <LoginScreen onSignedIn={() => router.replace(MOBILE_ROUTES.start)} />;
}
