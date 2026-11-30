import { screen } from "@testing-library/react-native";

import { MOBILE_LABELS } from "@/constants/mobile";

import { renderWithProviders } from "@/test/render";

import { GLASS_BACKDROP_TEST_ID } from "../GlassBackdrop";
import { LoginScreen } from "../LoginScreen";

jest.mock("@/lib/auth/auth-session");

const L = MOBILE_LABELS.login;

describe("glass sign-in screen", () => {
  it("shows the logo, the app name, the title, the form and the notice", async () => {
    await renderWithProviders(<LoginScreen onSignedIn={jest.fn()} />);

    expect(screen.getByRole("image", { name: MOBILE_LABELS.appName })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: L.title })).toBeOnTheScreen();
    expect(screen.getByLabelText(L.username)).toBeOnTheScreen();
    expect(screen.getByText(L.footerNotice)).toBeOnTheScreen();
    expect(screen.getByText(`© ${new Date().getFullYear()}`)).toBeOnTheScreen();
  });

  it("keeps the dotted, blurred backdrop away from screen readers", async () => {
    await renderWithProviders(<LoginScreen onSignedIn={jest.fn()} />);

    const backdrop = screen.getByTestId(GLASS_BACKDROP_TEST_ID, { includeHiddenElements: true });
    expect(backdrop).toHaveProp("accessibilityElementsHidden", true);
    expect(backdrop).toHaveProp("importantForAccessibility", "no-hide-descendants");
  });
});
