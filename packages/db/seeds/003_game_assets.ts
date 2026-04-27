import type { Kysely } from "kysely";

interface AssetData {
  slug: string;
  mimeType: string;
}

/**
 * Detect asset type from MIME type or filename
 * Defaults to "image" for backwards compatibility
 */
function detectAssetType(mimeType: string, slug?: string): "image" | "sound" {
  // Check MIME type first
  if (mimeType.startsWith("audio/")) {
    return "sound";
  }

  // Check filename extension as fallback
  if (slug) {
    const ext = slug.split(".").pop()?.toLowerCase();
    if (ext && ["wav", "mp3", "ogg", "m4a"].includes(ext)) {
      return "sound";
    }
  }

  // Default to image for backwards compatibility
  return "image";
}

// Map of game slugs to their assets
const GAME_ASSETS: Record<string, AssetData[]> = {
  "survey-says": [
    {
      slug: "heart-full",
      mimeType: "image/png",
    },
    {
      slug: "heart-empty",
      mimeType: "image/png",
    },
    {
      slug: "logo",
      mimeType: "image/png",
    },
    // Sounds are in SURVEY_SAYS_SOUNDS asset set, not game-specific assets
  ],
  "survey-says-daily": [
    {
      slug: "heart-full",
      mimeType: "image/png",
    },
    {
      slug: "heart-empty",
      mimeType: "image/png",
    },
    {
      slug: "logo",
      mimeType: "image/png",
    },
    {
      slug: "answer-slot-empty",
      mimeType: "image/png",
    },
    // Sounds are in SURVEY_SAYS_SOUNDS asset set, not game-specific assets
  ],
  "password-daily": [
    {
      slug: "logo",
      mimeType: "image/png",
    },
  ],
  "clown-car": [
    {
      slug: "card-back",
      mimeType: "image/png",
    },
    {
      slug: "number-0",
      mimeType: "image/webp",
    },
    {
      slug: "number-1",
      mimeType: "image/webp",
    },
    {
      slug: "number-2",
      mimeType: "image/webp",
    },
    {
      slug: "number-3",
      mimeType: "image/webp",
    },
    {
      slug: "number-4",
      mimeType: "image/webp",
    },
    {
      slug: "number-5",
      mimeType: "image/webp",
    },
    {
      slug: "number-6",
      mimeType: "image/webp",
    },
    {
      slug: "number-7",
      mimeType: "image/webp",
    },
    {
      slug: "number-8",
      mimeType: "image/webp",
    },
    {
      slug: "number-9",
      mimeType: "image/webp",
    },
    {
      slug: "number-10",
      mimeType: "image/webp",
    },
    {
      slug: "number-11",
      mimeType: "image/webp",
    },
    {
      slug: "number-12",
      mimeType: "image/webp",
    },
    {
      slug: "modifier-plus2",
      mimeType: "image/webp",
    },
    {
      slug: "modifier-plus4",
      mimeType: "image/webp",
    },
    {
      slug: "modifier-plus6",
      mimeType: "image/webp",
    },
    {
      slug: "modifier-plus8",
      mimeType: "image/webp",
    },
    {
      slug: "modifier-plus10",
      mimeType: "image/webp",
    },
    {
      slug: "modifier-times2",
      mimeType: "image/webp",
    },
    {
      slug: "action-freeze",
      mimeType: "image/webp",
    },
    {
      slug: "action-second-chance",
      mimeType: "image/webp",
    },
    {
      slug: "action-flip-three",
      mimeType: "image/webp",
    },
  ],
};

const ASSET_BASE_URL = "https://cinderella-dev.s3.us-east-2.amazonaws.com/seeds/assets";

export async function seed(db: Kysely<any>): Promise<void> {
  for (const [gameSlug, assets] of Object.entries(GAME_ASSETS)) {
    // Find the game
    const game = await db
      .selectFrom("games")
      .select("id")
      .where("slug", "=", gameSlug)
      .executeTakeFirst();

    if (!game) {
      console.warn(`Game '${gameSlug}' not found in database, skipping asset seeding`);
      continue;
    }

    // Find the game version (version 1, forge engine)
    const gameVersion = await db
      .selectFrom("gameVersions")
      .select("id")
      .where("gameId", "=", game.id)
      .where("version", "=", 1)
      .executeTakeFirst();

    if (!gameVersion) {
      console.warn(`Game version for '${gameSlug}' not found in database, skipping asset seeding`);
      continue;
    }

    // Insert assets for this game
    for (const asset of assets) {
      // Determine file extension from mimeType
      const extension = asset.mimeType === "image/png" ? "png" : "webp";
      // Construct URL: base_url/game-slug/asset-slug.extension
      const assetUrl = `${ASSET_BASE_URL}/${gameSlug}/${asset.slug}.${extension}`;
      const assetType = detectAssetType(asset.mimeType, asset.slug);

      await db
        .insertInto("gameAssets")
        .values({
          gameId: game.id,
          gameVersionId: gameVersion.id,
          slug: asset.slug,
          url: assetUrl,
          mimeType: asset.mimeType,
          assetType,
        })
        .onConflict((oc) =>
          oc.columns(["gameId", "slug"]).doUpdateSet({
            url: assetUrl,
            mimeType: asset.mimeType,
            assetType,
            gameVersionId: gameVersion.id,
          }),
        )
        .execute();

      console.log(`✅ Seeded asset: ${asset.slug} (${assetType}) for ${gameSlug}`);
    }
  }
}
