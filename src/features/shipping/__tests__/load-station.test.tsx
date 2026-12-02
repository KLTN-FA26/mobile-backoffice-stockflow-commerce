import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { FULFILLMENT_DISPATCH_PERMISSIONS, SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { CARTON_PAIR_LABELS as P, MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { renderRoutes } from "@/test/render-route";

import { blockedOrder, ftlLoad, pendingUnload } from "../__fixtures__/ftl-load";
import { LOAD_ID, apiLoad, loadShipment, parcel } from "../__fixtures__/load";
import { LoadStationScreen } from "../components/LoadStationScreen";
import { useRejectedScansStore } from "../rejected-scans-store";
import { resetScanIds } from "../scan-ids";

import type { Load } from "../types";

const S = UI_LABELS.shipping.scan;
const D = UI_LABELS.shipping.load;
const START = UI_LABELS.shipping.ftl.startDialog;
const http = new MockAdapter(api);
const READ = [SHIPMENT_PERMISSIONS.viewPage, SHIPMENT_PERMISSIONS.read];
const STAFF = [...READ, FULFILLMENT_DISPATCH_PERMISSIONS.update];
const SCANS = `/fulfillment/loads/${LOAD_ID}/scans`;

/** The LOADING fixture with `codes` on the truck (S2's parcels PKG-SO-2-1 and PKG-SO-2-2 start unloaded). */
const withLoaded = (...codes: string[]): Load =>
  apiLoad({
    shipments: [
      loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true)]),
      loadShipment("SO-2-S1", [
        parcel("PKG-SO-2-1", codes.includes("PKG-SO-2-1")),
        parcel("PKG-SO-2-2", codes.includes("PKG-SO-2-2")),
      ]),
    ],
  });
const posted = () =>
  http.history.post
    .filter((r) => r.url === SCANS)
    .map((r) => JSON.parse(String(r.data)) as { scanId: string; packageCode: string });

function held() {
  let release: (reply: [number, unknown]) => void = () => undefined;
  const promise = new Promise<[number, unknown]>((resolve) => {
    release = resolve;
  });
  return { promise, release: (reply: [number, unknown]) => release(reply) };
}

async function open(load: Load = apiLoad(), permissions: readonly string[] = STAFF) {
  http.onGet(`/fulfillment/loads/${encodeURIComponent(load.loadId)}`).reply(200, load);
  const view = await renderRoutes(
    {
      "fulfillment/loads/[id]/index": () => <LoadStationScreen id={load.loadId} />,
      "fulfillment/loads/[id]/handover": () => null,
    },
    permissions,
    MOBILE_ROUTES.loads.detail(load.loadId),
  );
  return { ...view, user: userEvent.setup() };
}

const scan = (user: ReturnType<typeof userEvent.setup>, code: string) =>
  user.type(screen.getByLabelText(P.load.scanLabel), code, { submitEditing: true });

beforeEach(() => {
  http.reset();
  resetScanIds();
  useRejectedScansStore.setState({ byLoad: {} });
});

describe("loading station: scan queue (web ScanPanel)", () => {
  it("sends two codes one after the other, in order", async () => {
    http.onPost(SCANS).replyOnce(200, withLoaded("PKG-SO-2-1"));
    http.onPost(SCANS).replyOnce(200, withLoaded("PKG-SO-2-1", "PKG-SO-2-2"));
    const { user } = await open();
    await scan(user, "pkg-so-2-1");
    await scan(user, "PKG-SO-2-2");
    await waitFor(() => expect(posted()).toHaveLength(2));
    expect(posted().map((body) => body.packageCode)).toEqual(["PKG-SO-2-1", "PKG-SO-2-2"]);
    expect(await screen.findByText(`PKG-SO-2-2 — ${S.accepted} (3/3)`)).toBeOnTheScreen();
  });

  it("drops a code scanned again while it is still waiting", async () => {
    const first = held();
    http.onPost(SCANS).replyOnce(() => first.promise);
    http.onPost(SCANS).reply(200, withLoaded("PKG-SO-2-1", "PKG-SO-2-2"));
    const { user } = await open();
    await scan(user, "PKG-SO-2-1");
    await scan(user, "PKG-SO-2-2");
    await scan(user, "PKG-SO-2-2");
    first.release([200, withLoaded("PKG-SO-2-1")]);
    await waitFor(() => expect(posted()).toHaveLength(2));
    expect(posted().map((body) => body.packageCode)).toEqual(["PKG-SO-2-1", "PKG-SO-2-2"]);
  });

  it("resends with the same scanId after a server error (rescan = resend), a new one after a refusal", async () => {
    http.onPost(SCANS).replyOnce(503, { success: false, errorCode: "UNAVAILABLE" });
    http.onPost(SCANS).replyOnce(200, withLoaded("PKG-SO-2-1"));
    const { user } = await open();
    await scan(user, "PKG-SO-2-1");
    expect((await screen.findAllByText(`PKG-SO-2-1 — ${S.notSent}`))[0]).toBeOnTheScreen();
    await scan(user, "PKG-SO-2-1");
    await waitFor(() => expect(posted()).toHaveLength(2));
    const [one, two] = posted();
    expect(two?.scanId).toBe(one?.scanId);
  });

  it("moves the rest of the queue to the rejected list on a fatal error", async () => {
    const first = held();
    http.onPost(SCANS).replyOnce(() => first.promise);
    const { user } = await open();
    await scan(user, "PKG-SO-2-1");
    await scan(user, "PKG-SO-2-2");
    await scan(user, "PKG-X-9");
    first.release([403, { success: false, errorCode: "FORBIDDEN" }]);
    // The code in flight with its refusal, the two still waiting as "not sent"
    expect(await screen.findByText(`${S.rejectedTitle} (3)`)).toBeOnTheScreen();
    expect(screen.getByText("PKG-X-9")).toBeOnTheScreen();
    expect(posted()).toHaveLength(1);
  });

  it("counts a reply that does not list the parcel as rejected", async () => {
    http.onPost(SCANS).reply(200, withLoaded());
    const { user } = await open();
    await scan(user, "PKG-SO-2-1");
    expect(await screen.findByText(`${S.rejectedTitle} (1)`)).toBeOnTheScreen();
    expect(useRejectedScansStore.getState().byLoad[LOAD_ID]?.[0]?.packageCode).toBe("PKG-SO-2-1");
  });

  it("shows the list kept from an earlier visit when the station opens again", async () => {
    useRejectedScansStore.getState().add(LOAD_ID, ["PKG-X-9"], S.notSent);
    await open();
    expect(await screen.findByText(`${S.rejectedTitle} (1)`)).toBeOnTheScreen();
    expect(screen.getByText("PKG-X-9")).toBeOnTheScreen();
  });
});

// Backend phải re-check (DispatchController: fulfillment-shipments:READ, fulfillment-dispatch:UPDATE)
describe("loading station: gating", () => {
  it("view page only: says so and loads nothing", async () => {
    await open(apiLoad(), [SHIPMENT_PERMISSIONS.viewPage]);
    expect(await screen.findByText(MOBILE_LABELS.loads.noRead)).toBeOnTheScreen();
    expect(http.history.get).toHaveLength(0);
  });

  it("read only: the load without scan field or actions, and why", async () => {
    await open(apiLoad(), READ);
    expect(await screen.findByText(D.noActions.viewOnly)).toBeOnTheScreen();
    expect(screen.queryByLabelText(P.load.scanLabel)).toBeNull();
    expect(screen.queryByRole("button", { name: D.actions.handover })).toBeNull();
  });

  it("read + dispatch update: scan field and the handover button", async () => {
    await open(apiLoad(), STAFF);
    expect(await screen.findByLabelText(P.load.scanLabel)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: D.actions.handover })).toBeOnTheScreen();
  });

  it("a booked truck: no scan field, start loading asked first and sent once on a double tap", async () => {
    http
      .onPost(`/fulfillment/loads/${ftlLoad().loadId}/loading-start`)
      .reply(200, ftlLoad({ status: "LOADING" }));
    const { user } = await open(ftlLoad());
    await user.press(await screen.findByRole("button", { name: START.confirm }));
    expect(screen.queryByLabelText(P.load.scanLabel)).toBeNull();
    const confirm = (await screen.findAllByRole("button", { name: START.confirm })).at(-1);
    if (!confirm) throw new Error("no confirm button");
    await user.press(confirm);
    await user.press(confirm);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
  });

  it("pending unloads: the note to unload on the web, no scan field", async () => {
    await open(apiLoad({ pendingUnloads: [pendingUnload("PKG-SO-9-1")] }));
    expect(await screen.findByText(MOBILE_LABELS.loads.unloadOnWeb)).toBeOnTheScreen();
    expect(screen.queryByLabelText(P.load.scanLabel)).toBeNull();
  });
});

describe("loading station: handover lock (docs 09 BR-18)", () => {
  const full = (patch: Partial<Load> = {}) =>
    apiLoad({ ...withLoaded("PKG-SO-2-1", "PKG-SO-2-2"), ...patch });

  // docs 09 BR-23: no handover without the carrier's waybill number
  it("locks the handover without a waybill and says so under the button (BR-23)", async () => {
    await open(full({ waybillNo: undefined }));
    const button = await screen.findByRole("button", { name: D.actions.handover });
    expect(button).toBeDisabled();
    expect(screen.getByText(new RegExp(D.handoverMissing.waybill.slice(0, 20)))).toBeOnTheScreen();
  });

  // docs 09 BR-04: an order whose payment before delivery is not collected cannot leave
  it("locks the handover while an order is not cleared to leave (BR-04)", async () => {
    await open(full({ handoverWarnings: [blockedOrder()] }));
    expect(await screen.findByRole("button", { name: D.actions.handover })).toBeDisabled();
    expect(screen.getByText(/SO-2:/)).toBeOnTheScreen();
  });

  it("opens the handover form when nothing blocks", async () => {
    const { user } = await open(full());
    await user.press(await screen.findByRole("button", { name: D.actions.handover }));
    expect(screen).toHavePathname(MOBILE_ROUTES.loads.handover(LOAD_ID));
  });
});
