import { render, screen } from "@testing-library/react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { __setCameraPermission } from "@/test/mocks/expo-camera";

import { CameraScanner } from "../CameraScanner";

/** The part of a rendered host node this test walks: its style and its parent. */
type HostNode = { props: { style?: unknown }; parent: HostNode | null };

// An iPhone with a Dynamic Island: the window's top inset is 59pt.
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual<object>("react-native-safe-area-context"),
  initialWindowMetrics: {
    frame: { x: 0, y: 0, width: 393, height: 852 },
    insets: { top: 59, bottom: 34, left: 0, right: 0 },
  },
}));

const TITLE = "Quét LPN";

/** The top padding of the bar holding the title: what keeps it clear of the notch. */
function headerPaddingTop(): unknown {
  let node: HostNode | null = screen.getByRole("header", { name: TITLE });
  while (node) {
    const style = node.props.style;
    const flat = Object.assign({}, ...[style].flat(Infinity).filter(Boolean)) as Record<
      string,
      unknown
    >;
    if (flat.paddingTop !== undefined) return flat.paddingTop;
    node = node.parent;
  }
  return undefined;
}

// iPhone: the camera modal's title and close button sat under the Dynamic Island. The modal covers the session banner,
// which hands the screens under it a top inset of 0, so the scanner measures its own edges.
it("keeps the camera's header clear of the notch, even under the session banner's zero top inset", async () => {
  __setCameraPermission({ granted: true });
  await render(
    <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 34, left: 0, right: 0 }}>
      <CameraScanner requestId="r-1" mode="single" title={TITLE} onClose={jest.fn()} />
    </SafeAreaInsetsContext.Provider>,
  );

  expect(headerPaddingTop()).toBe(59);
});
