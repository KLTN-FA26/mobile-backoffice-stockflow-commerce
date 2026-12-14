import { DELIVERY_ERROR_MESSAGES as M } from "@/constants/mobile/driver-delivery";

import { ApiError } from "@/lib/api/error";

import { deliveryErrorMessage } from "./delivery-errors";
import { PhotoUploadError, uploadLocalFile } from "./delivery-upload";

const mockUpload = jest.fn();

jest.mock("expo-file-system", () => ({
  UploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
  File: class {
    size = 2048;
    digest = () => Promise.resolve("f".repeat(64));
    upload = (...args: unknown[]): unknown => mockUpload(...args);
  },
}));

const LOCAL = { uri: "file:///cache/pod.jpg", name: "pod.jpg", contentType: "image/jpeg" };
const SLOT = { uploadId: "u-1", uploadUrl: "https://store/u-1", headers: { "x-sig": "1" } };

beforeEach(() => mockUpload.mockReset());

describe("uploadLocalFile — hash, declare, PUT to the signed URL", () => {
  it("declares name, type, size and SHA-256, PUTs the bytes with the signed headers, returns the upload id", async () => {
    mockUpload.mockResolvedValue({ status: 200, body: "", headers: {} });
    const declare = jest.fn().mockResolvedValue(SLOT);
    await expect(uploadLocalFile(LOCAL, declare)).resolves.toBe("u-1");
    expect(declare).toHaveBeenCalledWith({
      fileName: "pod.jpg",
      contentType: "image/jpeg",
      sizeBytes: 2048,
      sha256: "f".repeat(64),
    });
    expect(mockUpload).toHaveBeenCalledWith("https://store/u-1", {
      httpMethod: "PUT",
      uploadType: 0,
      headers: { "x-sig": "1" },
    });
  });

  it("a storage refusal or no network is a PhotoUploadError", async () => {
    mockUpload.mockResolvedValue({ status: 403, body: "", headers: {} });
    await expect(uploadLocalFile(LOCAL, () => Promise.resolve(SLOT))).rejects.toEqual(
      new PhotoUploadError(403),
    );
    mockUpload.mockRejectedValue(new Error("offline"));
    await expect(uploadLocalFile(LOCAL, () => Promise.resolve(SLOT))).rejects.toBeInstanceOf(
      PhotoUploadError,
    );
  });

  it("a refused declaration stays the BE's ApiError and nothing is PUT", async () => {
    const refused = new ApiError(400, "VALIDATION_FAILED", "bad");
    await expect(uploadLocalFile(LOCAL, () => Promise.reject(refused))).rejects.toBe(refused);
    expect(mockUpload).not.toHaveBeenCalled();
  });
});

describe("deliveryErrorMessage — P5-api-contract errors in Vietnamese", () => {
  it("maps each contract code, the upload failure, and falls back", () => {
    for (const code of [
      "SHIPMENT_ALREADY_SETTLED",
      "SHIPMENT_NOT_ARRIVED",
      "DELIVERY_CARTONS_INCOMPLETE",
      "DELIVERY_EXCEPTION_SHAPE",
      "DELIVERY_INCIDENT_REQUIRED",
      "DELIVERY_FILES_INVALID",
      "DELIVERY_REASON_RETIRED",
      "OPTIMISTIC_LOCK",
    ] as const) {
      expect(deliveryErrorMessage(new ApiError(400, code, "x"))).toBe(M[code]);
    }
    expect(deliveryErrorMessage(new PhotoUploadError(null))).toBe(M.uploadFailed);
    expect(deliveryErrorMessage(new ApiError(500, "SOMETHING_NEW", "Lỗi máy chủ"))).toBe("Lỗi máy chủ");
    expect(deliveryErrorMessage(new ApiError(500, "SOMETHING_NEW", ""))).toBe(M.generic);
    expect(deliveryErrorMessage(new Error("boom"))).toBe(M.generic);
  });
});
