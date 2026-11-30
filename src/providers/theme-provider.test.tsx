import { render, screen } from "@testing-library/react-native";
import { Appearance, Text, useColorScheme } from "react-native";

import { useAppStore } from "@/lib/store/use-app-store";

import { ThemeProvider, useResolvedScheme } from "./theme-provider";

import type { ReactElement } from "react";

// Under Jest NativeWind's runtime is off (it skips registering components when NODE_ENV is
// "test"), and the real `vars()` returns an opaque object that only that runtime can read. A
// transparent stand-in lets the test see which variables the provider hands down.
jest.mock("nativewind", () => ({
  vars: (variables: Record<string, string>) => ({ ...variables }),
}));

const mockStatusBar = jest.fn((_props: { style?: string }) => null);
jest.mock("expo-status-bar", () => ({
  StatusBar: (props: { style?: string }) => mockStatusBar(props),
}));

jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockedUseColorScheme = jest.mocked(useColorScheme);

function Probe(): ReactElement {
  return <Text>{useResolvedScheme()}</Text>;
}

async function renderProvider() {
  await render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
}

/** The style the provider's root View received, flattened into one object. */
function rootStyle(): Record<string, unknown> {
  const root = screen.toJSON();
  if (root === null || Array.isArray(root)) throw new Error("expected a single root node");
  return Object.assign({}, ...[root.props.style].flat(Infinity));
}

beforeEach(() => {
  mockStatusBar.mockClear();
  mockedUseColorScheme.mockReturnValue("light");
  useAppStore.setState(useAppStore.getInitialState(), true);
});

// Owner, 2026-11-30: the app is built and checked in the light theme only.
describe("ThemeProvider (light only)", () => {
  it.each([
    ["light", "dark"],
    ["dark", "light"],
    ["dark", "dark"],
    ["system", "dark"],
  ] as const)("stays light with the theme %s and the system %s", async (theme, system) => {
    mockedUseColorScheme.mockReturnValue(system);
    useAppStore.getState().setTheme(theme);
    await renderProvider();
    expect(screen.getByText("light")).toBeTruthy();
    expect(mockStatusBar).toHaveBeenLastCalledWith({ style: "dark" });
  });

  it("fills the screen", async () => {
    await renderProvider();
    expect(rootStyle().flex).toBe(1);
  });

  it("asks the native appearance for light, so pickers and alerts match", async () => {
    const setColorScheme = jest.spyOn(Appearance, "setColorScheme").mockImplementation(() => {});
    useAppStore.getState().setTheme("dark");
    await renderProvider();
    expect(setColorScheme).toHaveBeenLastCalledWith("light");
    setColorScheme.mockRestore();
  });
});
