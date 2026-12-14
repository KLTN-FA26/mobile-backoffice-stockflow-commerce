/**
 * The Việc của tôi tab (owner MOB-TAB-0303): a card only for someone who may open its screen and read its data.
 * The permission sets are the real ones (seeded in the cache); the card data and the hero are the stand-ins.
 */
import { screen, userEvent } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { router } from "expo-router";

import { MOBILE_ROUTES } from "@/constants/mobile";
import { MY_WORK_LABELS } from "@/constants/mobile/my-work";
import { PERMISSION_QUERY } from "@/constants/permissions";

import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";

import { renderWithProviders } from "@/test/render";

import { MY_WORK_CARD_TEST_ID, MY_WORK_SKELETON_TEST_ID } from "./MyWorkCard";
import { MyWorkScreen } from "./MyWorkScreen";
import { useCycleCountCard, usePackingCard, usePickingCard, usePutawayCard } from "./use-card-data";

import type { CardData } from "./types";

jest.mock("@/lib/config", () => ({
  APP_CONFIG: { ok: true, apiUrl: "https://api.test/api/v1" },
}));
jest.mock("../HubHero", () => ({ HubHero: () => null }));
jest.mock("../GlassPane", () => ({
  GlassBackground: ({ children }: { children: unknown }) => children,
}));
jest.mock("./use-card-data", () => ({
  useCycleCountCard: jest.fn(),
  usePackingCard: jest.fn(),
  usePickingCard: jest.fn(),
  usePutawayCard: jest.fn(),
}));

// BE seed codes written out (not read from the constants), so a card reading the wrong code fails here.
const PICKING = ["fulfillment-pick-lists:VIEW_PAGE", "fulfillment-pick-lists:READ"];
const PACKING = ["fulfillment-packages:VIEW_PAGE", "fulfillment-packages:READ"];
const PUTAWAY = ["warehouse-putaway-trips:VIEW_PAGE", "warehouse-putaway-trips:READ"];
const COUNTS = ["inventory-cycle-counts:VIEW_PAGE", "inventory-cycle-counts:READ"];

const ALL = {
  picking: "Lấy hàng",
  packing: "Kiểm thùng",
  putaway: "Cất hàng",
  cycle: "Kiểm kê",
};

const oneRow = (title: string, href: string): CardData => ({
  state: "ready",
  total: 1,
  retry: jest.fn(),
  rows: [{ key: title, title, href }],
});

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.getState().logout();
  jest.mocked(usePickingCard).mockReturnValue(oneRow("SO-1", MOBILE_ROUTES.picking.task("t-1")));
  jest.mocked(usePackingCard).mockReturnValue(oneRow("SO-2", MOBILE_ROUTES.packing.task("p-1")));
  jest.mocked(usePutawayCard).mockReturnValue(oneRow("Chuyến", MOBILE_ROUTES.putaway.myTrip));
  jest
    .mocked(useCycleCountCard)
    .mockReturnValue(oneRow("CC-1", MOBILE_ROUTES.inventory.cycleCount("c-1")));
});

const cardTitles = () =>
  screen.getAllByRole("header").map((header) => String(header.props.children).split(" · ")[0]);

describe("MyWorkScreen", () => {
  it("shows every card to someone with all four permissions, in the order of the brief", async () => {
    await renderWithProviders(<MyWorkScreen />, {
      permissions: [...PICKING, ...PACKING, ...PUTAWAY, ...COUNTS],
    });
    expect(cardTitles()).toEqual(Object.values(ALL));
  });

  it("hides the card of an area the account has no permission for", async () => {
    await renderWithProviders(<MyWorkScreen />, { permissions: [...PICKING, ...PUTAWAY] });
    expect(cardTitles()).toEqual([ALL.picking, ALL.putaway]);
    expect(usePackingCard).not.toHaveBeenCalled();
    expect(useCycleCountCard).not.toHaveBeenCalled();
  });

  // P4 (owner, 11/12/2026): trips are done on the web — the trip permissions bring no "Xếp xe" card any more
  it("has no trip card for an account that may read trips", async () => {
    await renderWithProviders(<MyWorkScreen />, {
      permissions: [...PICKING, "fulfillment-shipments:VIEW_PAGE", "fulfillment-shipments:READ"],
    });
    expect(cardTitles()).toEqual([ALL.picking]);
  });

  it("needs both the page and the read permission", async () => {
    // Page only: the screen opens but its list is not readable. Read only: no way into the screen.
    await renderWithProviders(<MyWorkScreen />, {
      permissions: [PICKING[0] ?? "", PACKING[1] ?? "", ...COUNTS],
    });
    expect(cardTitles()).toEqual([ALL.cycle]);
  });

  it("says there is no work for an account with none of the four permissions", async () => {
    await renderWithProviders(<MyWorkScreen />, { permissions: ["inventory-stock-items:READ"] });
    expect(screen.getByText(MY_WORK_LABELS.noCards)).toBeOnTheScreen();
    expect(screen.queryByTestId(MY_WORK_CARD_TEST_ID)).not.toBeOnTheScreen();
  });

  it("opens the task of a row and the list of Xem tất cả in the existing screens", async () => {
    const navigate = jest.spyOn(router, "navigate").mockImplementation(() => undefined);
    const user = userEvent.setup();
    await renderWithProviders(<MyWorkScreen />, { permissions: [...PICKING, ...PUTAWAY] });

    await user.press(screen.getByRole("button", { name: "SO-1" }));
    expect(navigate).toHaveBeenLastCalledWith(
      MOBILE_ROUTES.inMyWork(MOBILE_ROUTES.picking.task("t-1")),
    );

    const seeAll = screen.getAllByRole("button", { name: MY_WORK_LABELS.seeAll });
    await user.press(seeAll[0] as (typeof seeAll)[number]);
    expect(navigate).toHaveBeenLastCalledWith(MOBILE_ROUTES.inMyWork(MOBILE_ROUTES.picking.list));
    await user.press(seeAll[1] as (typeof seeAll)[number]);
    expect(navigate).toHaveBeenLastCalledWith(MOBILE_ROUTES.inMyWork(MOBILE_ROUTES.putaway.myTrip));
    navigate.mockRestore();
  });

  it("keeps each card's own state: one loading, one failed, one empty", async () => {
    jest
      .mocked(usePickingCard)
      .mockReturnValue({ state: "loading", rows: [], total: 0, retry: jest.fn() });
    jest
      .mocked(usePackingCard)
      .mockReturnValue({ state: "error", rows: [], total: 0, retry: jest.fn() });
    jest
      .mocked(usePutawayCard)
      .mockReturnValue({ state: "ready", rows: [], total: 0, retry: jest.fn() });
    await renderWithProviders(<MyWorkScreen />, {
      permissions: [...PICKING, ...PACKING, ...PUTAWAY],
    });
    expect(screen.getByTestId(MY_WORK_SKELETON_TEST_ID)).toBeOnTheScreen();
    expect(screen.getByText(MY_WORK_LABELS.loadFailed)).toBeOnTheScreen();
    expect(screen.getByText(MY_WORK_LABELS.cards.putaway.empty)).toBeOnTheScreen();
  });

  it("shows a skeleton card, not a blank tab, while the permissions load", async () => {
    // Signed in, but the permission answer is held back: nothing is known yet, so no card is decided.
    useAuthStore.getState().login(
      {
        userId: "u-test",
        username: "test",
        email: "test@stockflow.vn",
        fullName: "Test",
        status: "ACTIVE",
        roles: [],
        lastLoginAt: null,
        mustChangePassword: false,
      },
      Date.now() + 3_600_000,
    );
    const http = new MockAdapter(api);
    http.onGet(PERMISSION_QUERY.path).reply(() => new Promise(() => undefined));
    await renderWithProviders(<MyWorkScreen />);
    expect(screen.getByTestId(MY_WORK_SKELETON_TEST_ID)).toBeOnTheScreen();
    expect(screen.queryByText(MY_WORK_LABELS.noCards)).not.toBeOnTheScreen();
    http.restore();
  });
});
