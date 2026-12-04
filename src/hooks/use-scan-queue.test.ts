import { act, renderHook } from "@testing-library/react-native";

import { useScanQueue } from "./use-scan-queue";

function deferred() {
  let done: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    done = resolve;
  });
  return { promise, done };
}

describe("useScanQueue", () => {
  it("handles codes one after another and counts the same code queued twice once", async () => {
    const first = deferred();
    const seen: string[] = [];
    const handle = jest.fn(async (code: string) => {
      seen.push(`start ${code}`);
      if (code === "A") await first.promise;
      seen.push(`end ${code}`);
    });
    const { result } = await renderHook(() => useScanQueue(handle));
    expect(result.current.pending).toBe(false);

    await act(async () => {
      result.current.scan("A");
      result.current.scan(" a ");
      result.current.scan("B");
    });
    expect(result.current.pending).toBe(true);
    expect(seen).toEqual(["start A"]);

    await act(async () => {
      first.done();
      await Promise.resolve();
    });
    await act(async () => undefined);
    expect(seen).toEqual(["start A", "end A", "start B", "end B"]);
    expect(result.current.pending).toBe(false);

    // Free again once its turn is over
    await act(async () => result.current.scan("A"));
    expect(handle).toHaveBeenCalledTimes(3);
  });

  it("goes on after a handler that fails", async () => {
    const handle = jest.fn(async (code: string) => {
      if (code === "BAD") throw new Error("boom");
    });
    const { result } = await renderHook(() => useScanQueue(handle));
    await act(async () => {
      result.current.scan("BAD");
      result.current.scan("GOOD");
    });
    expect(handle.mock.calls.map(([code]) => code)).toEqual(["BAD", "GOOD"]);
    expect(result.current.pending).toBe(false);
  });

  it("uses the latest handler and sets nothing after unmount", async () => {
    const first = deferred();
    const old = jest.fn(() => first.promise);
    const next = jest.fn(async () => undefined);
    const { result, rerender, unmount } = await renderHook(
      ({ handle }: { handle: (code: string) => Promise<void> }) => useScanQueue(handle),
      { initialProps: { handle: old } },
    );
    await rerender({ handle: next });
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    await act(async () => result.current.scan("X"));
    expect(old).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
    await unmount();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
