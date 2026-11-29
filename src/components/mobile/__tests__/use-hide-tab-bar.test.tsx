import { renderHook } from "@testing-library/react-native";

import { useTabScreenOptions } from "../tab-bar";
import { useHideTabBar } from "../use-hide-tab-bar";

const mockSetOptions = jest.fn();
let mockCleanup: (() => void) | undefined;

jest.mock("expo-router", () => ({
  useNavigation: () => ({ getParent: () => ({ setOptions: mockSetOptions }) }),
  // Runs the focus effect at once and keeps its mockCleanup, as leaving the screen would run it.
  useFocusEffect: (effect: () => (() => void) | undefined) => {
    mockCleanup = effect();
  },
}));

describe("useHideTabBar", () => {
  it("hides the tab bar while the screen is focused", async () => {
    await renderHook(() => useHideTabBar());
    expect(mockSetOptions).toHaveBeenLastCalledWith({
      tabBarStyle: { display: "none", height: 0 },
    });
  });

  // Review finding: `tabBarStyle: undefined` replaced the app's style with the library default.
  it("gives the tab bar back its own style (height, colour, no top border) on the way out", async () => {
    const { result } = await renderHook(() => ({
      options: useTabScreenOptions(),
      hide: useHideTabBar(),
    }));
    mockCleanup?.();
    expect(mockSetOptions).toHaveBeenLastCalledWith({
      tabBarStyle: result.current.options.tabBarStyle,
    });
  });
});
