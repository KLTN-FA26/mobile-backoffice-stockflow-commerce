import { fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { toast as sonner } from "sonner-native";

import { CYCLE_COUNT_LABELS as L, CYCLE_COUNT_ERROR_MESSAGES } from "@/constants/cycle-count";
import { INVENTORY_LABELS } from "@/constants/inventory";
import { MOBILE_LABELS } from "@/constants/mobile";
import { CYCLE_COUNT_PERMISSIONS as P, WAREHOUSE_PERMISSIONS } from "@/constants/permissions";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { renderRoutes } from "@/test/render-route";

import {
  cycleCountFixture,
  cycleCountLineFixture,
  cycleCountSummaryFixture,
} from "../__fixtures__/cycle-count";
import { CycleCountListScreen } from "../components/CycleCountListScreen";
import { CycleCountStationScreen } from "../components/CycleCountStationScreen";

const http = new MockAdapter(api);
const ME = "11111111-2222-4333-8444-555555555555";
const VIEWER = [P.viewPage, P.read];
const COUNTER = [...VIEWER, P.update];
const APPROVER = [...VIEWER, P.update, P.approve];
const page = (items: object[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

const A = cycleCountLineFixture({ locationCode: "HCM-A01-1-B", lpn: "LPN-A" });
const B = cycleCountLineFixture({ locationCode: "HCM-A01-1-B", lpn: "LPN-B" });
const SHEET = cycleCountFixture({ assignedUserId: ME, lines: [A, B] });
const DETAIL = `/inventory/cycle-counts/${SHEET.id}`;
const lineUrl = (lineId: string) => `${DETAIL}/lines/${lineId}/count`;

function StationRoute() {
  return <CycleCountStationScreen id={SHEET.id} />;
}

async function openList(permissions: readonly string[] = COUNTER) {
  await renderRoutes(
    { "warehouse/inventory/cycle-counts/index": CycleCountListScreen },
    permissions,
    "/warehouse/inventory/cycle-counts",
  );
  return userEvent.setup();
}

async function openStation(permissions: readonly string[] = COUNTER) {
  await renderRoutes(
    { "warehouse/inventory/cycle-counts/[id]": StationRoute },
    permissions,
    `/warehouse/inventory/cycle-counts/${SHEET.id}`,
    ME,
  );
  return userEvent.setup();
}

const scan = (user: ReturnType<typeof userEvent.setup>, label: string, code: string) =>
  user.type(screen.getByLabelText(label), code, { submitEditing: true });

const WH = "8b9f6fa3-78fc-4552-930b-01d5daf5a0c2";

beforeEach(() => {
  http.reset();
  useAppStore.setState(useAppStore.getInitialState(), true);
  http.onGet("/warehouses").reply(200, { items: [{ id: WH, prefix: "HCM", name: "Kho HCM" }] });
  http.onGet(DETAIL).reply(200, SHEET);
});

describe("cycle count list", () => {
  it("says so without inventory-cycle-counts:READ and loads nothing", async () => {
    await openList([P.viewPage]);
    expect(await screen.findByText(INVENTORY_LABELS.denied)).toBeOnTheScreen();
    expect(http.history.get).toHaveLength(0);
  });

  it("lists the sheets with their source, day and progress", async () => {
    http
      .onGet("/inventory/cycle-counts")
      .reply(
        200,
        page([cycleCountSummaryFixture({ countNumber: "CC-1", lineCount: 4, countedCount: 1 })]),
      );
    await openList();
    expect(await screen.findByText("CC-1")).toBeOnTheScreen();
    expect(screen.getByText(MOBILE_LABELS.cycleCount.lineCount(1, 4))).toBeOnTheScreen();
  });

  it("offers a retry when the sheets do not load", async () => {
    http.onGet("/inventory/cycle-counts").replyOnce(500);
    http
      .onGet("/inventory/cycle-counts")
      .reply(200, page([cycleCountSummaryFixture({ countNumber: "CC-2" })]));
    const user = await openList();
    await user.press(await screen.findByRole("button", { name: MOBILE_LABELS.retry }));
    expect(await screen.findByText("CC-2")).toBeOnTheScreen();
  });

  it("lists the default warehouse's sheets, and every warehouse once that is chosen", async () => {
    useAppStore.getState().setDefaultWarehouse("u-1", WH);
    http.onGet("/inventory/cycle-counts").reply(200, page([]));
    const user = await openList([...COUNTER, WAREHOUSE_PERMISSIONS.read]);
    // N9: filled from the default warehouse; a warehouse without sheets is a filter that matched nothing
    expect(await screen.findByText(MOBILE_LABELS.noResultsTitle)).toBeOnTheScreen();
    expect(http.history.get.find((r) => r.url === "/inventory/cycle-counts")?.params).toMatchObject(
      { warehouseId: WH },
    );
    await user.press(screen.getByRole("button", { name: new RegExp(`Kho HCM`) }));
    await waitFor(() =>
      expect(
        http.history.get.filter((r) => r.url === "/inventory/cycle-counts").at(-1)?.params
          ?.warehouseId,
      ).toBeUndefined(),
    );
    expect(await screen.findByText(L.noCounts)).toBeOnTheScreen();
  });

  it("keeps a warehouse-scoped worker on their assigned warehouse, without 'Mọi kho'", async () => {
    const BDG = "3180bc06-46ca-4118-b416-492e02e202f1";
    http.onGet("/warehouses").reply(200, {
      items: [
        { id: WH, prefix: "HCM", name: "Kho HCM" },
        { id: BDG, prefix: "BDG", name: "Kho Bình Dương" },
      ],
    });
    http.onGet("/inventory/cycle-counts").reply(200, page([]));
    await renderRoutes(
      { "warehouse/inventory/cycle-counts/index": CycleCountListScreen },
      [...COUNTER, WAREHOUSE_PERMISSIONS.read],
      "/warehouse/inventory/cycle-counts?warehouseId=all",
      "u-1",
      [{ id: BDG, prefix: "BDG" }],
    );
    // No default chosen and "all" in the link: still their own warehouse (UI-only, the BE scopes too)
    await waitFor(() =>
      expect(
        http.history.get.filter((r) => r.url === "/inventory/cycle-counts").at(-1)?.params,
      ).toMatchObject({ warehouseId: BDG }),
    );
    expect(screen.queryByRole("button", { name: /Kho Bình Dương/ })).toBeNull();
    await fireEvent.press(screen.getByLabelText(MOBILE_LABELS.filter));
    expect(await screen.findByText("Kho Bình Dương")).toBeOnTheScreen();
    expect(screen.queryByText("Kho HCM")).toBeNull();
    expect(screen.queryByText(MOBILE_LABELS.cycleCount.chooseWarehouse)).toBeNull();
  });

  it("says no sheet is planned yet", async () => {
    http.onGet("/inventory/cycle-counts").reply(200, page([]));
    await openList();
    expect(await screen.findByText(L.noCounts)).toBeOnTheScreen();
  });
});

describe("cycle count station", () => {
  it("counts a carton seen at the scanned location", async () => {
    http.onPut(lineUrl(A.id)).reply(200, { ...SHEET, lines: [{ ...A, found: true }, B] });
    const user = await openStation();
    await screen.findByLabelText(L.scanLocation);
    await scan(user, L.scanLocation, "hcm-a01-1-b");
    expect(await screen.findByText(L.scanLocationSet("HCM-A01-1-B"))).toBeOnTheScreen();
    await scan(user, L.scanCarton, "lpn-a");
    expect(await screen.findByText(L.scanPresent("LPN-A"))).toBeOnTheScreen();
    expect(JSON.parse(String(http.history.put[0]?.data))).toEqual({ found: true });
  });

  it("sends a carton scanned twice while its count runs only once", async () => {
    let release: () => void = () => undefined;
    http.onPut(lineUrl(A.id)).reply(
      () =>
        new Promise((resolve) => {
          release = () => resolve([200, { ...SHEET, lines: [{ ...A, found: true }, B] }]);
        }),
    );
    const user = await openStation();
    await screen.findByLabelText(L.scanLocation);
    await scan(user, L.scanLocation, "HCM-A01-1-B");
    await scan(user, L.scanCarton, "LPN-A");
    await scan(user, L.scanCarton, "LPN-A");
    await waitFor(() => expect(http.history.put).toHaveLength(1));
    release();
    expect(await screen.findByText(L.scanPresent("LPN-A"))).toBeOnTheScreen();
    expect(http.history.put).toHaveLength(1);
  });

  it("adds a carton the sheet did not plan, at the location being counted", async () => {
    http.onPost(`${DETAIL}/lines`).reply(200, SHEET);
    const user = await openStation();
    await screen.findByLabelText(L.scanLocation);
    await scan(user, L.scanLocation, "HCM-A01-1-B");
    await scan(user, L.scanCarton, "LPN-NEW");
    expect(await screen.findByText(L.scanAdded("LPN-NEW"))).toBeOnTheScreen();
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      locationCode: "HCM-A01-1-B",
      lpn: "LPN-NEW",
    });
  });

  it("does not count a planned carton scanned at another location", async () => {
    const user = await openStation();
    await screen.findByLabelText(L.scanLocation);
    await scan(user, L.scanLocation, "HCM-B02-1-A");
    await scan(user, L.scanCarton, "LPN-A");
    expect(await screen.findByText(L.scanWrongLocation("LPN-A", "HCM-A01-1-B"))).toBeOnTheScreen();
    expect(http.history.put).toHaveLength(0);
  });

  it("shows the BE's refusal of a scan", async () => {
    http
      .onPut(lineUrl(A.id))
      .reply(409, { success: false, errorCode: "CYCLE_COUNT_NOT_OPEN", message: "closed" });
    const user = await openStation();
    await screen.findByLabelText(L.scanLocation);
    await scan(user, L.scanLocation, "HCM-A01-1-B");
    await scan(user, L.scanCarton, "LPN-A");
    expect(await screen.findByText(CYCLE_COUNT_ERROR_MESSAGES.notOpen)).toBeOnTheScreen();
  });

  it("marks a carton not found", async () => {
    http.onPut(lineUrl(B.id)).reply(200, { ...SHEET, lines: [A, { ...B, found: false }] });
    const user = await openStation();
    await user.press(await screen.findByRole("button", { name: L.markMissingFor("LPN-B") }));
    await waitFor(() => expect(http.history.put).toHaveLength(1));
    expect(JSON.parse(String(http.history.put[0]?.data))).toEqual({ found: false });
    // The line now reads "Không thấy" and offers no second report
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: L.markMissingFor("LPN-B") })).toBeNull(),
    );
  });

  it("reports a carton not found once, however fast it is pressed, and locks the other lines meanwhile", async () => {
    let release: () => void = () => undefined;
    http.onPut(lineUrl(B.id)).reply(
      () =>
        new Promise((resolve) => {
          release = () => resolve([200, { ...SHEET, lines: [A, { ...B, found: false }] }]);
        }),
    );
    await openStation();
    const missingB = await screen.findByRole("button", { name: L.markMissingFor("LPN-B") });
    await fireEvent.press(missingB);
    await fireEvent.press(missingB);
    await waitFor(() => expect(http.history.put).toHaveLength(1));
    expect(screen.getByRole("button", { name: L.markMissingFor("LPN-A") })).toBeDisabled();
    release();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: L.markMissingFor("LPN-A") })).toBeEnabled(),
    );
    expect(http.history.put).toHaveLength(1);
  });

  it("says why a carton could not be reported not found, and reloads a sheet that changed", async () => {
    http.onPut(lineUrl(B.id)).reply(409, { success: false, errorCode: "CYCLE_COUNT_NOT_OPEN" });
    const user = await openStation();
    await user.press(await screen.findByRole("button", { name: L.markMissingFor("LPN-B") }));
    await waitFor(() =>
      expect(sonner.error).toHaveBeenCalledWith(CYCLE_COUNT_ERROR_MESSAGES.notOpen),
    );
    await waitFor(() => expect(http.history.get.filter((r) => r.url === DETAIL)).toHaveLength(2));
  });

  it("keeps Nộp phiếu locked until every carton is counted", async () => {
    await openStation();
    expect(await screen.findByText(L.submitBlocked)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: L.submit })).toBeDisabled();
  });

  it("submits a fully counted sheet after confirming", async () => {
    const counted = {
      ...SHEET,
      status: "IN_PROGRESS",
      lines: [
        { ...A, found: true },
        { ...B, found: false },
      ],
    };
    http.onGet(DETAIL).reply(200, counted);
    http.onPost(`${DETAIL}/submission`).reply(200, { ...counted, status: "COMPLETED" });
    const user = await openStation();
    await user.press(await screen.findByRole("button", { name: L.submit }));
    expect(await screen.findByText(L.submitDescription)).toBeOnTheScreen();
    const buttons = screen.getAllByRole("button", { name: L.submit });
    const confirm = buttons[buttons.length - 1];
    if (!confirm) throw new Error("confirm missing");
    await user.press(confirm);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(http.history.post[0]?.url).toBe(`${DETAIL}/submission`);
    // The sheet closes and the bar says what is left is the manager's
    expect(await screen.findByText(MOBILE_LABELS.cycleCount.managerOnWeb)).toBeOnTheScreen();
    expect(screen.queryByText(L.submitDescription)).toBeNull();
  });

  it("shows a refused submission in the sheet, and not again once the sheet reopens", async () => {
    const counted = {
      ...SHEET,
      status: "IN_PROGRESS",
      lines: [
        { ...A, found: true },
        { ...B, found: true },
      ],
    };
    http.onGet(DETAIL).reply(200, counted);
    http
      .onPost(`${DETAIL}/submission`)
      .reply(409, { success: false, errorCode: "CYCLE_COUNT_NOT_ASSIGNEE" });
    const user = await openStation();
    await user.press(await screen.findByRole("button", { name: L.submit }));
    const confirm = () => screen.getAllByRole("button", { name: L.submit }).at(-1) ?? null;
    const first = confirm();
    if (!first) throw new Error("confirm missing");
    await user.press(first);
    expect(await screen.findByText(CYCLE_COUNT_ERROR_MESSAGES.notAssignee)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.cancel }));
    await waitFor(() => expect(screen.queryByText(L.submitDescription)).toBeNull());
    await user.press(screen.getByRole("button", { name: L.submit }));
    expect(await screen.findByText(L.submitDescription)).toBeOnTheScreen();
    expect(screen.queryByText(CYCLE_COUNT_ERROR_MESSAGES.notAssignee)).toBeNull();
  });

  it("only shows the sheet to who may read but not count", async () => {
    await openStation(VIEWER);
    expect(await screen.findByText(L.lines)).toBeOnTheScreen();
    expect(screen.queryByLabelText(L.scanLocation)).toBeNull();
    expect(screen.queryByRole("button", { name: L.markMissingFor("LPN-A") })).toBeNull();
    expect(screen.queryByRole("button", { name: L.submit })).toBeNull();
  });

  it("tells a counter on a blind sheet the books are hidden, and never rebuilds them", async () => {
    // BR-07: the BE leaves `booked` out for the counter — counted lines still show no books or variance
    http.onGet(DETAIL).reply(200, { ...SHEET, lines: [{ ...A, found: false }, B] });
    await openStation();
    expect(await screen.findByText(L.blindHint)).toBeOnTheScreen();
    expect(screen.getByText(L.assignedToYou)).toBeOnTheScreen();
    expect(screen.queryByText(new RegExp(L.booked))).toBeNull();
    expect(screen.queryByText(new RegExp(L.shortage))).toBeNull();
  });

  it("shows the books and the variance to who may approve", async () => {
    http.onGet(DETAIL).reply(200, {
      ...SHEET,
      lines: [{ ...A, booked: true, found: false }, B],
    });
    await openStation(APPROVER);
    expect(
      await screen.findByText(`${L.booked}: ${L.bookedYes} · ${L.variance}: ${L.shortage}`),
    ).toBeOnTheScreen();
    expect(screen.queryByText(L.blindHint)).toBeNull();
  });

  it("points who may cancel an open sheet to the web", async () => {
    await openStation([...VIEWER, P.approve]);
    expect(await screen.findByText(MOBILE_LABELS.cycleCount.managerOnWeb)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: L.submit })).toBeNull();
  });

  it("shows nothing to do on a closed sheet", async () => {
    http.onGet(DETAIL).reply(200, { ...SHEET, status: "COMPLETED" });
    await openStation();
    expect(await screen.findByText(MOBILE_LABELS.cycleCount.managerOnWeb)).toBeOnTheScreen();
    expect(screen.queryByLabelText(L.scanLocation)).toBeNull();
  });
});
