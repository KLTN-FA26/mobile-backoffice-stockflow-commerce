/** A quick-open card (owner MOB-TAB-0303): count, rows that open the task, "Xem tất cả", and its states. */
import { screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import { Truck } from "lucide-react-native";

import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";
import { MY_WORK_LABELS } from "@/constants/mobile/my-work";

import { renderWithProviders } from "@/test/render";

import {
  MY_WORK_EMPTY_TEST_ID,
  MY_WORK_ROW_TEST_ID,
  MY_WORK_SKELETON_TEST_ID,
  MyWorkCard,
} from "./MyWorkCard";

import type { CardData, WorkRow } from "./types";

const LIST = "/fulfillment/loads";
const EMPTY = "Không có gì.";

const row = (n: number): WorkRow => ({
  key: `r${n}`,
  title: `Việc ${n}`,
  subtitle: `Chi tiết ${n}`,
  href: `/task/${n}`,
});

const ready = (rows: WorkRow[], total = rows.length): CardData => ({
  state: "ready",
  rows,
  total,
  retry: jest.fn(),
});

async function show(data: CardData) {
  const view = await renderWithProviders(
    <MyWorkCard title="Xếp xe" icon={Truck} empty={EMPTY} listHref={LIST} data={data} />,
  );
  return { ...view, user: userEvent.setup() };
}

let navigate: jest.SpyInstance;
beforeEach(() => {
  navigate = jest.spyOn(router, "navigate").mockImplementation(() => undefined);
});
afterEach(() => navigate.mockRestore());

describe("MyWorkCard", () => {
  it("shows a skeleton and no count while loading", async () => {
    await show({ state: "loading", rows: [], total: 0, retry: jest.fn() });
    expect(screen.getByTestId(MY_WORK_SKELETON_TEST_ID)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Xếp xe" })).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: MOBILE_LABELS.loading })).toBeOnTheScreen();
    expect(screen.queryByTestId(MY_WORK_EMPTY_TEST_ID)).not.toBeOnTheScreen();
  });

  it("says so in the card when there is no work, and keeps the way to the full list", async () => {
    const { user } = await show(ready([]));
    expect(screen.getByTestId(MY_WORK_EMPTY_TEST_ID)).toHaveTextContent(EMPTY);
    await user.press(screen.getByRole("button", { name: MY_WORK_LABELS.seeAll }));
    expect(navigate).toHaveBeenCalledWith(MOBILE_ROUTES.inMyWork(LIST));
  });

  it("titles the card with its count and opens the task of a tapped row", async () => {
    const { user } = await show(ready([row(1), row(2)]));
    expect(screen.getByRole("header", { name: "Xếp xe · 2" })).toBeOnTheScreen();
    expect(screen.getAllByTestId(MY_WORK_ROW_TEST_ID)).toHaveLength(2);
    expect(screen.getByText("Chi tiết 2")).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Việc 2" }));
    expect(navigate).toHaveBeenCalledWith(MOBILE_ROUTES.inMyWork("/task/2"));
  });

  it("shows three rows and counts the rest; Xem tất cả opens the list", async () => {
    const rows = [row(1), row(2), row(3), row(4)];
    const { user } = await show(ready(rows, 9));
    expect(screen.getAllByTestId(MY_WORK_ROW_TEST_ID)).toHaveLength(3);
    expect(screen.queryByText("Việc 4")).not.toBeOnTheScreen();
    expect(screen.getByText(MY_WORK_LABELS.more(6))).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: MY_WORK_LABELS.seeAll }));
    expect(navigate).toHaveBeenCalledWith(MOBILE_ROUTES.inMyWork(LIST));
  });

  it("fails quietly: a line and a retry in the card, no toast, no count", async () => {
    const retry = jest.fn();
    const { user } = await show({ state: "error", rows: [], total: 0, retry });
    expect(screen.getByText(MY_WORK_LABELS.loadFailed)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Xếp xe" })).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: MY_WORK_LABELS.retry }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });
});
