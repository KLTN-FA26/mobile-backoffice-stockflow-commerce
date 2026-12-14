import { Tabs } from "expo-router";
import { CircleUserRound, LayoutGrid, ListTodo, Truck } from "lucide-react-native";

import { DRIVER_TRIP_LABELS, MOBILE_LABELS } from "@/constants/mobile";

import { FloatingTabBar } from "@/components/mobile/FloatingTabBar";
import { RouteErrorBoundary } from "@/components/mobile/RouteErrorBoundary";
import { tabIcon, useTabScreenOptions } from "@/components/mobile/tab-bar";
import { useNavVisibility } from "@/components/mobile/use-nav-visibility";

export { RouteErrorBoundary as ErrorBoundary };

const TAB_ICONS = {
  "(functions)": LayoutGrid,
  "(my-work)": ListTodo,
  driver: Truck,
  account: CircleUserRound,
};

/**
 * Chức năng · Việc của tôi · Chuyến của tôi (P4) · Tài khoản. Tabs show by permission code (`useNavVisibility`): a driver-only
 * account sees Chuyến của tôi + Tài khoản. A hidden open tab redirects to the first visible one. Backend phải re-check (BR-51).
 */
export default function TabsLayout() {
  const screenOptions = useTabScreenOptions();
  const { tabs } = useNavVisibility();
  const hidden = !tabs.work;

  return (
    <Tabs
      backBehavior="history"
      screenOptions={screenOptions}
      tabBar={(props) => <FloatingTabBar {...props} icons={TAB_ICONS} />}
    >
      <Tabs.Screen
        name="(functions)"
        options={{ title: MOBILE_LABELS.tabs.functions, tabBarIcon: tabIcon(LayoutGrid), hidden }}
      />
      <Tabs.Screen
        name="(my-work)"
        options={{ title: MOBILE_LABELS.tabs.myWork, tabBarIcon: tabIcon(ListTodo), hidden }}
      />
      <Tabs.Screen
        name="driver"
        options={{
          title: DRIVER_TRIP_LABELS.tab,
          tabBarIcon: tabIcon(Truck),
          hidden: !tabs.driver,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: MOBILE_LABELS.tabs.account, tabBarIcon: tabIcon(CircleUserRound) }}
      />
    </Tabs>
  );
}
