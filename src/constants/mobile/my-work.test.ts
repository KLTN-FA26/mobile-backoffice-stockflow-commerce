import { MY_WORK_LABELS } from "./my-work";

describe("my-work packing card wording", () => {
  // Same words as the web's "Phiên kiểm thùng đang dở": x scanned of n, y done (LPN + shipping label)
  it("says scanned x/n and checked y, never 'dán nhãn'", () => {
    const text = MY_WORK_LABELS.cards.packing.progress(2, 1, 3);
    expect(text).toBe("Đã quét 2/3 · đã kiểm 1");
    expect(text).not.toMatch(/dán nhãn/i);
  });
});
