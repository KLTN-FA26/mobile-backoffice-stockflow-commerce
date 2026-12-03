import { useSegments } from "expo-router";

import { MyWorkScreen } from "@/features/my-work/MyWorkScreen";

import { HubMenu } from "@/components/mobile/HubMenu";

/** The root of both work tabs: the group in the path says which one this is. */
export default function WorkHomeRoute() {
  const segments: string[] = useSegments();
  return segments.includes("(my-work)") ? <MyWorkScreen /> : <HubMenu />;
}
