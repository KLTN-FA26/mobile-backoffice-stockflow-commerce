import { MutationObserver, onlineManager } from "@tanstack/react-query";

import { makeAppQueryClient } from "./app-query-client";

afterEach(() => onlineManager.setOnline(true));

describe("makeAppQueryClient — mutations while offline (api-conventions §3.3, owner chose (b) 2026-11-30)", () => {
  it("sends a mutation even when the phone reports no connection, so the network error shows at once", async () => {
    onlineManager.setOnline(false);
    const client = makeAppQueryClient();
    const send = jest
      .fn<Promise<never>, [undefined]>()
      .mockRejectedValue(new Error("Network Error"));
    const observer = new MutationObserver<never, Error, undefined>(client, { mutationFn: send });

    await expect(observer.mutate(undefined)).rejects.toThrow("Network Error");

    expect(send).toHaveBeenCalledTimes(1);
    expect(observer.getCurrentResult().isPaused).toBe(false);
  });

  it("keeps the web defaults otherwise (no mutation retry)", () => {
    expect(makeAppQueryClient().getDefaultOptions().mutations?.retry).toBe(false);
  });
});
