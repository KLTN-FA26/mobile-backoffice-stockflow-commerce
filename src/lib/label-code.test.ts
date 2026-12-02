import { labelVersionOf } from "./label-code";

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
