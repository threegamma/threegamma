import { describe, expect, it, vi } from "vitest";
import { resolveLoomAssets } from "./LoomAssetResolver";

describe("resolveLoomAssets custom asset URL handling", () => {
  it("strips query params from custom asset URLs before signing", async () => {
    const s3Service = {
      generateSignedDownloadUrl: vi.fn().mockResolvedValue("https://signed.example/asset.png"),
    };
    const redis = {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue("OK"),
    };

    const result = await resolveLoomAssets(
      {
        s3Service: s3Service as unknown as Parameters<typeof resolveLoomAssets>[0]["s3Service"],
        redis: redis as unknown as Parameters<typeof resolveLoomAssets>[0]["redis"],
      },
      [],
      [
        {
          slug: "hero",
          url: "https://bucket.s3.us-east-1.amazonaws.com/games/42/assets/hero-123.png?X-Amz-Signature=abc",
        },
      ],
    );

    expect(s3Service.generateSignedDownloadUrl).toHaveBeenCalledWith(
      "games/42/assets/hero-123.png",
      3600,
    );
    expect(result.hero).toBe("https://signed.example/asset.png");
  });

  it("uses cached signed URL when present", async () => {
    const s3Service = {
      generateSignedDownloadUrl: vi.fn(),
    };
    const redis = {
      get: vi.fn().mockResolvedValue("https://cached.example/asset.png"),
      set: vi.fn(),
    };

    const result = await resolveLoomAssets(
      {
        s3Service: s3Service as unknown as Parameters<typeof resolveLoomAssets>[0]["s3Service"],
        redis: redis as unknown as Parameters<typeof resolveLoomAssets>[0]["redis"],
      },
      [],
      [
        {
          slug: "badge",
          url: "https://bucket.s3.us-east-1.amazonaws.com/games/9/assets/badge.png",
        },
      ],
    );

    expect(s3Service.generateSignedDownloadUrl).not.toHaveBeenCalled();
    expect(result.badge).toBe("https://cached.example/asset.png");
  });
});
