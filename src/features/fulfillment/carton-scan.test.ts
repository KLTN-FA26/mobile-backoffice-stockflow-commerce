import { apiSession, labeledCarton } from "./__fixtures__/carton-check";
import { toCartonCheckSession } from "./carton-check-api";
import { classifyCartonScan } from "./carton-scan";

const { cartons } = toCartonCheckSession(
  apiSession({ cartons: [labeledCarton(), ...apiSession().cartons.slice(1)] }),
);

describe("classifyCartonScan (one scan input for the carton check)", () => {
  it("reads the LPN of a carton of the session, any case and spacing", () => {
    for (const code of ["LPN000001", " lpn000001 "]) {
      const result = classifyCartonScan(code, cartons);
      expect(result.kind === "lpn" && result.carton.packageNo).toBe(1);
    }
    const second = classifyCartonScan("LPN000002", cartons);
    expect(second.kind === "lpn" && second.carton.lpn).toBe("LPN000002");
  });

  it("reads a shipping-label code of the session, with its version or without, any version", () => {
    for (const code of [
      "SO-20261010-000431-C1-V1",
      "so-20261010-000431-c2-v1",
      "SO-20261010-000431-C2-V7",
      "SO-20261010-000431-C2",
    ]) {
      expect(classifyCartonScan(code, cartons)).toEqual({ kind: "label" });
    }
  });

  it("an LPN-shaped code of no carton of the session is still sent (the BE refuses and tells the manager)", () => {
    for (const code of ["LPN999999", "lpn-20261010-000999", " LPN-20261010-000999 "]) {
      expect(classifyCartonScan(code, cartons)).toEqual({ kind: "foreignLpn" });
    }
    expect(classifyCartonScan("LPN000001", [])).toEqual({ kind: "foreignLpn" });
  });

  it("refuses a code that is neither LPN-shaped nor a label of the session", () => {
    for (const code of [
      "SO-20261010-000999-C1-V1",
      "SO-20261010-000431-C9-V1",
      "xyz",
      "8934567890123",
    ]) {
      expect(classifyCartonScan(code, cartons)).toEqual({ kind: "unknown" });
    }
  });

  it("refuses a label when the session has no cartons", () => {
    expect(classifyCartonScan("SO-20261010-000431-C1-V1", [])).toEqual({ kind: "unknown" });
  });

  it("an LPN wins over a label, as in the BE", () => {
    const [first] = cartons;
    if (!first) throw new Error("no carton");
    const clash = [{ ...first, lpn: "SO-20261010-000431-C2-V1" }, ...cartons.slice(1)];
    expect(classifyCartonScan("SO-20261010-000431-C2-V1", clash).kind).toBe("lpn");
  });
});
