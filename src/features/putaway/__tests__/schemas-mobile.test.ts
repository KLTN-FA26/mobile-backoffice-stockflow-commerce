import {
  bePutawayTaskPageSchema,
  bePutawayTaskSchema,
  putawayConfirmInputSchema,
} from "../schemas";
import { sortByLpn } from "../selectors";

import { task } from "./fixtures";

// Mobile-only: web covers the DTO parse through its api mock-contract suite (ported with the api in Task 2);
// these keep the per-file coverage gate on schemas/selectors.
describe("putaway schemas (mobile)", () => {
  it("parses a BE task and fills the list defaults", () => {
    const { suggestions: _s, overflowLocationCodes: _o, ...bare } = task();
    const parsed = bePutawayTaskSchema.parse(bare);
    expect(parsed.suggestions).toEqual([]);
    expect(parsed.overflowLocationCodes).toEqual([]);
  });

  it("parses a page of tasks", () => {
    const page = bePutawayTaskPageSchema.parse({
      items: [task()],
      page: 0,
      size: 200,
      totalElements: 1,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    expect(page.items).toHaveLength(1);
  });

  // docs 05 §4.4: LPN and bin are both required, trimmed, within BE limits
  it("requires a trimmed LPN and bin", () => {
    expect(putawayConfirmInputSchema.safeParse({ lpn: " ", locationCode: "A" }).success).toBe(
      false,
    );
    expect(putawayConfirmInputSchema.safeParse({ lpn: "L", locationCode: " " }).success).toBe(
      false,
    );
    expect(putawayConfirmInputSchema.parse({ lpn: " L ", locationCode: " B " })).toEqual({
      lpn: "L",
      locationCode: "B",
    });
  });

  it("sorts a task without LPN first", () => {
    expect(
      sortByLpn([task({ id: "a", lpn: "LPN-1" }), task({ id: "b", lpn: null })]).map((t) => t.id),
    ).toEqual(["b", "a"]);
  });
});
