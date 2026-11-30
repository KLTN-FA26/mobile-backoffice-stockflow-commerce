import { LAYOUT } from "./__fixtures__/layout";
import { placeRows } from "./place-list";

describe("placeRows", () => {
  it("lists shelves by code, then areas", () => {
    expect(placeRows(LAYOUT).map((row) => `${row.kind}:${row.code}`)).toEqual([
      "shelf:A01",
      "shelf:Z99",
      "area:RCV01",
    ]);
  });

  it("matches the code or the name, ignoring case and accents", () => {
    expect(placeRows(LAYOUT, "a01").map((row) => row.code)).toEqual(["A01"]);
    expect(placeRows(LAYOUT, "nhan hang").map((row) => row.code)).toEqual(["RCV01"]);
    expect(placeRows(LAYOUT, "  ")).toHaveLength(3);
    expect(placeRows(LAYOUT, "khong-co")).toEqual([]);
  });

  it("sorts codes with numbers naturally", () => {
    const shelf = LAYOUT.shelves[0];
    if (!shelf) throw new Error("fixture");
    const rows = placeRows({
      shelves: [
        { ...shelf, id: "s10", code: "A10" },
        { ...shelf, id: "s2", code: "A2" },
      ],
      areas: [],
    });
    expect(rows.map((row) => row.code)).toEqual(["A2", "A10"]);
  });
});
