import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { MOBILE_LABELS } from "@/constants/mobile";
import { WAREHOUSE_PERMISSIONS } from "@/constants/permissions";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { Text } from "@/components/ui";

import { renderRoutes } from "@/test/render-route";

import { GLASS_BACKDROP_TEST_ID } from "../GlassBackdrop";
import { SelectWarehouseScreen } from "../SelectWarehouseScreen";
import { WarehouseGate } from "../WarehouseGate";

const W = MOBILE_LABELS.workingWarehouse;
const ME = "u-1";
const READ = [WAREHOUSE_PERMISSIONS.read];
const BDG = { id: "wh-bdg", prefix: "BDG" };
const HNI = { id: "wh-hni", prefix: "HNI" };
const http = new MockAdapter(api);
const stored = () => useAppStore.getState().defaultWarehouseByUser[ME];

function GateProbe() {
  return (
    <WarehouseGate>
      {(needsChoice) => <Text>{needsChoice ? "needs-choice" : "app"}</Text>}
    </WarehouseGate>
  );
}

beforeEach(() => {
  http.reset();
  http.onGet("/warehouses").reply(200, {
    items: [
      { id: "wh-bdg", prefix: "BDG", name: "Kho Bình Dương", status: "ACTIVE" },
      { id: "wh-hni", prefix: "HNI", name: "Kho Hà Nội", status: "ACTIVE" },
    ],
  });
  useAppStore.setState(useAppStore.getInitialState(), true);
});

describe("select warehouse screen", () => {
  it("lists the assigned warehouses and saves the one tapped for this user", async () => {
    await renderRoutes(
      { "select-warehouse": SelectWarehouseScreen },
      READ,
      "/select-warehouse",
      ME,
      [BDG, HNI],
    );

    expect(await screen.findByText("HNI · Kho Hà Nội")).toBeOnTheScreen();
    await userEvent.press(screen.getByText("HNI · Kho Hà Nội"));

    expect(stored()).toBe("wh-hni");
  });

  // Owner, 2026-11-30: the picker shares the sign-in screen's glass look (outside the work area)
  it("shows the picker on the glass panel with the brand logo", async () => {
    await renderRoutes(
      { "select-warehouse": SelectWarehouseScreen },
      READ,
      "/select-warehouse",
      ME,
      [BDG, HNI],
    );

    expect(await screen.findByText("BDG · Kho Bình Dương")).toBeOnTheScreen();
    expect(screen.getByRole("image", { name: MOBILE_LABELS.appName })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: W.title })).toBeOnTheScreen();
    expect(
      screen.getByTestId(GLASS_BACKDROP_TEST_ID, { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  });

  it("offers sign out when no warehouse is assigned", async () => {
    await renderRoutes(
      { "select-warehouse": SelectWarehouseScreen },
      READ,
      "/select-warehouse",
      ME,
      [],
    );

    expect(await screen.findByText(W.emptyTitle)).toBeOnTheScreen();
    expect(screen.getByText(MOBILE_LABELS.account.signOut)).toBeOnTheScreen();
  });

  it("offers a retry when the warehouse list fails", async () => {
    http.onGet("/warehouses").reply(500);
    await renderRoutes(
      { "select-warehouse": SelectWarehouseScreen },
      READ,
      "/select-warehouse",
      ME,
    );

    expect(await screen.findByText(MOBILE_LABELS.retry)).toBeOnTheScreen();
  });
});

describe("warehouse gate", () => {
  it("asks for a warehouse when none is chosen", async () => {
    await renderRoutes({ index: GateProbe }, READ, "/", ME, [BDG, HNI]);

    expect(await screen.findByText("needs-choice")).toBeOnTheScreen();
  });

  it("chooses the only warehouse by itself and lets the app in", async () => {
    await renderRoutes({ index: GateProbe }, READ, "/", ME, [BDG]);

    expect(await screen.findByText("app")).toBeOnTheScreen();
    expect(stored()).toBe("wh-bdg");
  });

  it("lets the app in with a chosen warehouse that is still offered", async () => {
    useAppStore.getState().setDefaultWarehouse(ME, "wh-hni");
    await renderRoutes({ index: GateProbe }, READ, "/", ME, [BDG, HNI]);

    await waitFor(() => expect(screen.getByText("app")).toBeOnTheScreen());
  });

  it("does not hold back a user with no warehouse list to choose from", async () => {
    await renderRoutes({ index: GateProbe }, [], "/", ME);

    expect(await screen.findByText("app")).toBeOnTheScreen();
  });
});
