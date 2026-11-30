import { File } from "expo-file-system";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { printCartonLabels } from "../carton-api";

jest.mock("expo-file-system", () => {
  class MockFile {
    uri: string;
    static written: Uint8Array[] = [];
    constructor(...parts: { uri?: string }[] | string[]) {
      this.uri = `file:///cache/${String(parts[parts.length - 1])}`;
    }
    create() {}
    async write(bytes: Uint8Array) {
      MockFile.written.push(bytes);
    }
  }
  return { File: MockFile, Paths: { cache: { uri: "file:///cache/" } } };
});

const PDF = new Uint8Array([37, 80, 68, 70]).buffer;

afterEach(() => jest.restoreAllMocks());

describe("carton labels (PDF)", () => {
  it("asks for the line's labels and keeps the PDF as a file to open", async () => {
    const post = jest.spyOn(api, "post").mockResolvedValueOnce({
      status: 200,
      data: PDF,
      headers: { "content-disposition": 'attachment; filename="labels-GR-1.pdf"' },
    });

    const pdf = await printCartonLabels({ receiptLineId: "line-1", format: "A4_SHEET" });

    expect(post.mock.calls[0]?.[1]).toEqual({ receiptLineId: "line-1", format: "A4_SHEET" });
    expect(pdf).toEqual({ uri: "file:///cache/labels-GR-1.pdf", fileName: "labels-GR-1.pdf" });
    expect((File as unknown as { written: Uint8Array[] }).written.at(-1)).toEqual(
      new Uint8Array(PDF),
    );
  });

  it("turns the BE's JSON error in the binary body into an ApiError with its code", async () => {
    const body = new TextEncoder().encode(
      JSON.stringify({ success: false, errorCode: "STOCK_PACKAGE_NOT_FOUND", message: "x" }),
    ).buffer;
    jest.spyOn(api, "post").mockResolvedValueOnce({ status: 404, data: body, headers: {} });

    const failure = printCartonLabels({ lpns: ["LPN-1"], format: "A4_SHEET" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404, code: "STOCK_PACKAGE_NOT_FOUND" });
  });
});
