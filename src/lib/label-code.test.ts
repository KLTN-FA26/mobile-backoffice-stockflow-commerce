import { labelCodeOf, labelVersionOf } from "./label-code";

describe("labelVersionOf", () => {
  it("reads the version after -V, any case", () => {
    expect(labelVersionOf("SO-20261126-000001-C3-V2")).toBe(2);
    expect(labelVersionOf(" so-20261126-000001-c12-v10 ")).toBe(10);
  });

  it("gives nothing for a code without a version", () => {
    expect(labelVersionOf("SO-20261126-000001-C3")).toBeUndefined();
    expect(labelVersionOf("LPN000001")).toBeUndefined();
  });
});

describe("labelCodeOf", () => {
  it("drops the version and upper-cases, as the BE reads a scanned label", () => {
    expect(labelCodeOf("SO-20261126-000001-C3-V2")).toBe("SO-20261126-000001-C3");
    expect(labelCodeOf(" so-20261126-000001-c12-v10 ")).toBe("SO-20261126-000001-C12");
  });

  it("keeps a code without a version whole", () => {
    expect(labelCodeOf("so-20261126-000001-c3")).toBe("SO-20261126-000001-C3");
    expect(labelCodeOf("LPN000001")).toBe("LPN000001");
  });
});
