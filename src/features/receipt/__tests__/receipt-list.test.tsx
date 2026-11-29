import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { renderRouter } from "expo-router/testing-library";

import { RECEIPT_COUNT_LABELS, UI_LABELS } from "@/constants";
import { MOBILE_LABELS, RECEIPT_MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { makeQueryClient } from "@/lib/api/query-client";
import { useAuthStore } from "@/lib/auth/auth-store";
import { meKeys } from "@/lib/auth/me-permissions";

import { LIST_SCREEN_TEST_ID } from "@/components/shared/ListParts";
import { SKELETON_CARD_TEST_ID } from "@/components/shared/ListSkeleton";

import { apiReceipt, apiReceiptPage } from "../__fixtures__/receipt";
import { RECEIPT_ROLE_PERMISSIONS as ROLES } from "../__fixtures__/roles";
import { ReceiptListScreen } from "../components/ReceiptListScreen";

import type { ReactNode } from "react";

const http = new MockAdapter(api);
const RECEIPTS = "/goods-receipts";

async function openList(permissions: readonly string[], initialUrl = "/inbound/receipts") {
  const queryClient = makeQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false } });
  useAuthStore.getState().login(
    {
      userId: "u-1",
      username: "kho.bd1",
      email: "kho@stockflow.vn",
      fullName: "Kho",
      status: "ACTIVE",
      roles: [],
      lastLoginAt: null,
      mustChangePassword: false,
    },
    Date.now() + 3_600_000,
  );
  queryClient.setQueryData(
    meKeys.sessionPermissions("u-1", useAuthStore.getState().authorizationVersion),
    { roles: [], permissions: [...permissions], dataScope: "WAREHOUSE" },
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <BottomSheetModalProvider>{children}</BottomSheetModalProvider>
    </QueryClientProvider>
  );
  return renderRouter(
    { "inbound/receipts/index": () => <ReceiptListScreen /> },
    { initialUrl, wrapper },
  );
}

async function scrollToEnd() {
  await fireEvent.scroll(screen.getByTestId(LIST_SCREEN_TEST_ID), {
    nativeEvent: {
      contentOffset: { x: 0, y: 2100 },
      contentSize: { width: 400, height: 3000 },
      layoutMeasurement: { width: 400, height: 900 },
    },
  });
}

beforeEach(() => http.reset());

describe("receipt list", () => {
  it("shows card skeletons while the first page loads", async () => {
    http.onGet(RECEIPTS).reply(() => new Promise(() => undefined));
    await openList(ROLES.warehouseStaff);
    expect(screen.getAllByTestId(SKELETON_CARD_TEST_ID).length).toBeGreaterThan(0);
  });

  it("shows a receipt as a card: number, status and production order", async () => {
    http.onGet(RECEIPTS).reply(200, apiReceiptPage([apiReceipt({ number: "GR-0007" })]));
    await openList(ROLES.warehouseStaff);
    expect(await screen.findByText("GR-0007")).toBeOnTheScreen();
  });

  it("says there are no receipts yet when nothing is filtered", async () => {
    http.onGet(RECEIPTS).reply(200, apiReceiptPage([]));
    await openList(ROLES.warehouseStaff);
    expect(await screen.findByText(RECEIPT_MOBILE_LABELS.emptyTitle)).toBeOnTheScreen();
  });

  it("says nothing matches, with a way to clear the filters, when a filter is on", async () => {
    http.onGet(RECEIPTS).reply(200, apiReceiptPage([]));
    await openList(ROLES.warehouseStaff, "/inbound/receipts?status=Draft");
    expect(await screen.findByText(MOBILE_LABELS.clearFilters)).toBeOnTheScreen();
    expect(screen.queryByText(RECEIPT_MOBILE_LABELS.emptyTitle)).toBeNull();
  });

  it("shows the error screen with a retry when the list fails to load", async () => {
    http.onGet(RECEIPTS).reply(500, { success: false, errorCode: "INTERNAL_ERROR", message: "x" });
    await openList(ROLES.warehouseStaff);
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });

  it("asks for the next page when the list is scrolled to its end", async () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      apiReceipt({ id: `r${i}`, number: `GR-${i}` }),
    );
    http.onGet(RECEIPTS).reply((config) => {
      const page: unknown = config.params?.page;
      return page === 1
        ? [200, { ...apiReceiptPage([apiReceipt({ id: "r20", number: "GR-LAST" })]), page: 1 }]
        : [200, { ...apiReceiptPage(many), hasNext: true, totalElements: 21 }];
    });
    await openList(ROLES.warehouseStaff);
    await screen.findByText("GR-0");

    await scrollToEnd();

    expect(await screen.findByText("GR-LAST")).toBeOnTheScreen();
  });

  // Backend phải re-check (BR-01, BR-15 docs 03 §6) — the create button is UI-only gating.
  it("warehouse staff without production-order read see why they cannot create, not a button", async () => {
    http.onGet(RECEIPTS).reply(200, apiReceiptPage([]));
    await openList(ROLES.warehouseStaff);
    expect(
      await screen.findByText(RECEIPT_COUNT_LABELS.noProductionRead, { exact: false }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: RECEIPT_COUNT_LABELS.create.button })).toBeNull();
  });

  it("a warehouse manager gets the create button", async () => {
    http.onGet(RECEIPTS).reply(200, apiReceiptPage([apiReceipt()]));
    await openList(ROLES.warehouseManager);
    expect(
      await screen.findByRole("button", { name: RECEIPT_COUNT_LABELS.create.button }),
    ).toBeOnTheScreen();
  });

  it("a reader gets neither the button nor the reason", async () => {
    http.onGet(RECEIPTS).reply(200, apiReceiptPage([apiReceipt({ number: "GR-R" })]));
    await openList(ROLES.reader);
    await screen.findByText("GR-R");
    expect(screen.queryByRole("button", { name: RECEIPT_COUNT_LABELS.create.button })).toBeNull();
    expect(screen.queryByText(RECEIPT_COUNT_LABELS.noProductionRead, { exact: false })).toBeNull();
  });

  it("names the screen in its header", async () => {
    http.onGet(RECEIPTS).reply(200, apiReceiptPage([]));
    await openList(ROLES.warehouseStaff);
    await waitFor(() =>
      expect(screen.getByRole("header", { name: UI_LABELS.receipt.pageTitle })).toBeOnTheScreen(),
    );
  });
});
