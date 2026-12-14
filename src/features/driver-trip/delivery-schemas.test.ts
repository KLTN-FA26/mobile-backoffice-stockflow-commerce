import { shipmentCartonListSchema, uploadRequestSchema, uploadSlotSchema } from "./delivery-schemas";

describe("shipmentCartonListSchema (GET …/cartons)", () => {
  it("reads the cartons, the BE leaving out null fields", () => {
    expect(
      shipmentCartonListSchema.parse([{ packageId: "pkg-1", lpn: "LPN0001" }, { packageId: "pkg-2" }]),
    ).toEqual([{ packageId: "pkg-1", lpn: "LPN0001" }, { packageId: "pkg-2" }]);
    expect(shipmentCartonListSchema.safeParse([{ packageId: "" }]).success).toBe(false);
  });
});

describe("uploadSlotSchema (POST …/uploads)", () => {
  it("reads the contract's uploadUrl and headers", () => {
    expect(
      uploadSlotSchema.parse({
        uploadId: "u-1",
        uploadUrl: "https://store/put?sig=1",
        headers: { "x-amz-checksum-sha256": "abc" },
        expiresAt: "2026-12-11T05:00:00Z",
      }),
    ).toEqual({
      uploadId: "u-1",
      uploadUrl: "https://store/put?sig=1",
      headers: { "x-amz-checksum-sha256": "abc" },
    });
  });

  it("also reads `url` of the BE's current UploadSlot, and no headers as none", () => {
    expect(uploadSlotSchema.parse({ uploadId: "u-2", method: "PUT", url: "https://store/u-2" })).toEqual({
      uploadId: "u-2",
      uploadUrl: "https://store/u-2",
      headers: {},
    });
  });

  it("refuses a slot without any URL", () => {
    expect(uploadSlotSchema.safeParse({ uploadId: "u-3" }).success).toBe(false);
  });
});

describe("uploadRequestSchema", () => {
  const ok = {
    kind: "POD",
    fileName: "pod.jpg",
    contentType: "image/jpeg",
    sizeBytes: 120_000,
    sha256: "a".repeat(64),
  };

  it("needs a contract kind, a positive size and a lower-case hex SHA-256", () => {
    expect(uploadRequestSchema.safeParse(ok).success).toBe(true);
    expect(uploadRequestSchema.safeParse({ ...ok, kind: "PHOTO" }).success).toBe(false);
    expect(uploadRequestSchema.safeParse({ ...ok, sizeBytes: 0 }).success).toBe(false);
    expect(uploadRequestSchema.safeParse({ ...ok, sha256: "A".repeat(64) }).success).toBe(false);
  });
});
