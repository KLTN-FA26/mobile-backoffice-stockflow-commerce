import { Tabs } from "expo-router";
import { CircleUserRound, LayoutGrid, ListTodo } from "lucide-react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { FloatingTabBar } from "@/components/mobile/FloatingTabBar";
import { RouteErrorBoundary } from "@/components/mobile/RouteErrorBoundary";
import { tabIcon, useTabScreenOptions } from "@/components/mobile/tab-bar";

export { RouteErrorBoundary as ErrorBoundary };

const TAB_ICONS = {
  "(functions)": LayoutGrid,
  "(my-work)": ListTodo,
  account: CircleUserRound,
};

/**
 * Chức năng (first, so it opens first) · Việc của tôi · Tài khoản (owner MOB-TAB-0303). The three work groups
 * (Nhập hàng · Kho · Thực hiện đơn) are sections of Chức năng; what a user may open is decided per item
 * (`useNavVisibility`), not per tab, so the three tabs are always there. Back goes to the tab you came from.
 */
export default function TabsLayout() {
  const screenOptions = useTabScreenOptions();

  return (
    <Tabs
      backBehavior="history"
      screenOptions={screenOptions}
      tabBar={(props) => <FloatingTabBar {...props} icons={TAB_ICONS} />}
    >
      <Tabs.Screen
        name="(functions)"
        options={{ title: MOBILE_LABELS.tabs.functions, tabBarIcon: tabIcon(LayoutGrid) }}
      />
      <Tabs.Screen
        name="(my-work)"
        options={{ title: MOBILE_LABELS.tabs.myWork, tabBarIcon: tabIcon(ListTodo) }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: MOBILE_LABELS.tabs.account, tabBarIcon: tabIcon(CircleUserRound) }}
      />
    </Tabs>
  );
}
