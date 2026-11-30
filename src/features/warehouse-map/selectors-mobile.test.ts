import { LAYOUT } from "./__fixtures__/layout";
import { isLayoutEmpty, planLevel, shelfHeight, zoneColors } from "./selectors";

/** Selectors the mobile 2D map uses that the web suite exercises only through its 3D / editor components. */
describe("warehouse-map selectors used by the mobile plan", () => {
  const a01 = LAYOUT.shelves[0];
  const z99 = LAYOUT.shelves[1];

  it("planLevel picks the lowest level that has bins", () => {
    expect(a01 && planLevel(a01)?.id).toBe("level-a01-1");
    expect(z99 && planLevel(z99)).toBeUndefined();
  });

  it("shelfHeight is the highest level top, never below the default level height", () => {
    expect(a01 && shelfHeight(a01)).toBeCloseTo(2.9);
    expect(z99 && shelfHeight(z99)).toBeGreaterThan(0);
  });

  it("isLayoutEmpty only when there are no shelves, areas or boundaries", () => {
    expect(isLayoutEmpty(LAYOUT)).toBe(false);
    expect(isLayoutEmpty({ ...LAYOUT, shelves: [], areas: [], boundaries: [] })).toBe(true);
  });

  it("zoneColors keeps only zones with a colour", () => {
    const colors = zoneColors({
      zones: [...LAYOUT.zones, { id: "zone-b", name: "Không màu", color: null, version: 0 }],
    });
    expect([...colors.keys()]).toEqual(["zone-a"]);
  });
});
