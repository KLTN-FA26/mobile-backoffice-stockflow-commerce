import { act, renderHook } from "@testing-library/react-native";
import { useForm } from "react-hook-form";

import { useLogisticsVersion } from "../components/use-logistics-version";
import { logisticsToForm } from "../selectors";

import type { InventoryItem, LogisticsFormValues } from "../types";

const item = (version: number, unitOfMeasure: string): InventoryItem => ({
  id: "it-1",
  sku: "CUP-1",
  version,
  logistics: { unitOfMeasure, barcode: null, rotatable: true },
});

function useHarness(current: InventoryItem) {
  const form = useForm<LogisticsFormValues>({ defaultValues: logisticsToForm(current.logistics) });
  return { form, version: useLogisticsVersion(current, form) };
}

// Review: a background refetch must not leave the form on an old version (web `useItemSubmitHandlers`)
describe("useLogisticsVersion", () => {
  it("takes a newer version while the form is untouched, and resets the values", async () => {
    const { result, rerender } = await renderHook(
      (props: { current: InventoryItem }) => useHarness(props.current),
      {
        initialProps: { current: item(3, "PCS") },
      },
    );
    await rerender({ current: item(4, "BOX") });
    expect(result.current.version.version).toBe(4);
    expect(result.current.version.outdated).toBe(false);
    expect(result.current.form.getValues("unitOfMeasure")).toBe("BOX");
  });

  it("keeps the user's edit on the old version and says it is outdated", async () => {
    const { result, rerender } = await renderHook(
      (props: { current: InventoryItem }) => useHarness(props.current),
      {
        initialProps: { current: item(3, "PCS") },
      },
    );
    await act(async () =>
      result.current.form.setValue("unitOfMeasure", "KG", { shouldDirty: true }),
    );
    await rerender({ current: item(4, "BOX") });
    expect(result.current.version.version).toBe(3);
    expect(result.current.version.outdated).toBe(true);
    expect(result.current.form.getValues("unitOfMeasure")).toBe("KG");
  });
});
