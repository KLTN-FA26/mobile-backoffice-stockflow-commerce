import { screen, userEvent } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { MOBILE_LABELS } from "@/constants/mobile";
import { WAREHOUSE_PERMISSIONS } from "@/constants/permissions";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { renderRoutes } from "@/test/render-route";

import { WarehouseSwitcher } from "../WarehouseSwitcher";

const W = MOBILE_LABELS.workingWarehouse;
const ME = "u-1";
const READ = [WAREHOUSE_PERMISSIONS.read];
const ASSIGNED = [
  { id: "wh-bdg", prefix: "BDG" },
  { id: "wh-hni", prefix: "HNI" },
];
const http = new MockAdapter(api);

const Chip = () => <WarehouseSwitcher />;

beforeEach(() => {
  http.reset();
  http.onGet("/warehouses").reply(200, {
    items: [
      { id: "wh-bdg", prefix: "BDG", name: "Kho Bình Dương", status: "ACTIVE" },
      { id: "wh-hni", prefix: "HNI", name: "Kho Hà Nội", status: "ACTIVE" },
    ],
  });
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.getState().setDefaultWarehouse(ME, "wh-bdg");
});

describe("warehouse switcher chip", () => {
  it("shows the working warehouse's code and switches to another one from the sheet", async () => {
    await renderRoutes({ index: Chip }, READ, "/", ME, ASSIGNED);

    const chip = await screen.findByRole("button", {
      name: `${W.switchLabel}: BDG · Kho Bình Dương`,
    });
    expect(screen.getByText("BDG")).toBeOnTheScreen();

    await userEvent.press(chip);
    await userEvent.press(await screen.findByRole("radio", { name: "HNI · Kho Hà Nội" }));

    expect(useAppStore.getState().defaultWarehouseByUser[ME]).toBe("wh-hni");
  });

  it("shows nothing when there is no warehouse list to choose from", async () => {
    await renderRoutes({ index: Chip }, [], "/", ME);

    expect(screen.queryByRole("button", { name: new RegExp(W.switchLabel) })).toBeNull();
  });
});
