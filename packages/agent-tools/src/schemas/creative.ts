import { z } from "zod";

export const brainstormSchema = z
  .object({
    prompt: z.string().describe("What creative input you need"),
    context: z.string().optional().describe("Current game concept or relevant context"),
  })
  .describe(`Get creative inspiration for game design.

Use this when the user wants to explore themes, mechanics, or game feel.`);

export const generateAssetSchema = z
  .object({
    slug: z.string().describe("The asset slug identifier (e.g., 'knight-card', 'fire-icon')"),
    description: z
      .string()
      .describe(
        "What the asset should depict (e.g., 'A knight in dark armor holding a flaming sword')",
      ),
    transparent: z
      .boolean()
      .optional()
      .default(false)
      .describe(
        "Set to true for assets that should be transparent cutouts (e.g. game pieces, icons, marks). When true, describe only the subject itself — no backgrounds, frames, or decorative borders. False for backgrounds and textures.",
      ),
    orientation: z
      .enum(["square", "portrait", "landscape"])
      .optional()
      .default("square")
      .describe(
        "Aspect ratio: 'square' (1:1, default), 'portrait' (3:4, use for card images), 'landscape' (4:3).",
      ),
    matchAsset: z
      .string()
      .optional()
      .describe(
        "Slug of an existing asset to use as a visual reference. Two use cases: (1) **Targeted modification** — pass the asset's own slug when the user wants a specific change to an existing asset (color, detail, accessory) rather than a completely new image. The existing image becomes the reference so the change is applied to the recognizable original. (2) **Failed set item** — pass a sibling asset's slug when regenerating a failed item from a set (e.g., if 'token-shooting' failed, pass 'token-defense') to maintain visual consistency.",
      ),
  })
  .describe(
    `Generate a game asset image.

Use this to generate custom visual assets for the game. Call this concurrently with building when you know what assets the game needs. The first asset generated establishes the visual style reference; subsequent assets will match that style automatically.

Also use this after the game is built when the user wants to iterate on a specific asset.

For card images, use \`orientation: "portrait"\`. For sets of visually consistent assets (card decks, tile variants, icon families), prefer \`generateAssetSet\` instead.

**Regenerating failed set items:** If \`generateAssetSet\` failed on some items, use this tool with the \`matchAsset\` parameter pointing to a successfully generated sibling asset to maintain visual consistency.

After asset generation completes, call \`refreshPreview\` so the player sees the new images in the game preview.`,
  );

export const generateAssetSetSchema = z
  .object({
    sharedDescription: z
      .string()
      .describe(
        "Visual style all assets in this set share. For transparent cutouts: describe art style, colors, and proportions only (e.g., 'cute cartoon style, bold outlines, vibrant colors'). For non-transparent: can include frame/border style, background treatment, layout structure (e.g., 'ornate gold border with corner flourishes').",
      ),
    items: z
      .array(
        z.object({
          slug: z.string().describe("Asset slug for this item"),
          description: z
            .string()
            .describe(
              "What makes this item unique — the content that differs from other items in the set (e.g., 'green color scheme with emerald gem' or 'warrior character wielding a sword')",
            ),
        }),
      )
      .min(2)
      .describe("The assets to generate. First item establishes the visual template."),
    orientation: z
      .enum(["square", "portrait", "landscape"])
      .optional()
      .default("square")
      .describe(
        "Aspect ratio: 'square' (1:1, default), 'portrait' (3:4, use for cards), 'landscape' (4:3).",
      ),
    transparent: z
      .boolean()
      .optional()
      .default(false)
      .describe(
        "Set to true for assets that should be transparent cutouts (e.g. icon families, game pieces). When true, sharedDescription should describe subject style only — no frames, borders, or backgrounds. False for cards, tiles, and backgrounds.",
      ),
    matchAsset: z
      .string()
      .optional()
      .describe(
        "Slug of an existing asset to match the visual style of. When provided, all items in the set will be generated to match that asset's style instead of generating a new style from the first item.",
      ),
  })
  .describe(
    `Generate a set of visually consistent asset images.

Use this when a game needs multiple assets that share the same visual style/frame but differ in content. The first item establishes the visual template; subsequent items use it as a reference to maintain consistency.

Common patterns:
- **Card decks:** Use \`orientation: "portrait"\`. Card backs with different colors, card fronts with different illustrations, tier variants.
- **Tile sets:** Board tiles with shared border but different terrain/content.
- **Icon families:** Status icons, resource icons, or category markers with a shared visual style.

Examples:
- Card backs: sharedDescription="ornate scrollwork border with central gem motif", items with different color schemes
- Card fronts: sharedDescription="dark border with corner rank indicators", items with different character illustrations
- Tile variants: sharedDescription="hexagonal tile with stone border", items with different terrain (grass, water, mountain)

After generation completes, call \`refreshPreview\` so the player sees the new images.`,
  );

export const generateCoverArtSchema = z
  .object({
    gameTitle: z.string().describe("The title of the game"),
    gameDescription: z
      .string()
      .describe("A brief description of what the game is about and its core mechanics"),
    visualElements: z
      .string()
      .optional()
      .describe(
        "Specific visual elements to include (e.g., 'poker cards, medical syringes, dice')",
      ),
    chromeColor: z
      .string()
      .optional()
      .describe(
        "The game's chrome bar hex color (from --game-chrome or --game-primary in client/styles.css). Used as the cover art background color.",
      ),
  })
  .describe(`Generate cover art for the game.

Use this when the user asks to create cover art or the game needs visual branding. Read the game's client/styles.css to find the --game-chrome (or --game-primary) hex value and pass it as chromeColor.`);

export const updateStyleReferenceSchema = z
  .object({
    description: z
      .string()
      .optional()
      .describe(
        "Description of the desired visual style (e.g., 'dark sci-fi with neon accents', 'watercolor fantasy'). Required unless clearing.",
      ),
    clear: z
      .boolean()
      .optional()
      .describe(
        "Set to true to clear the current style reference. The next generated asset will establish a new one.",
      ),
  })
  .describe(
    `Update the visual style reference used for asset generation.

Use this when the user wants to change the overall visual direction of the game's assets. Generates a new reference image from the description, or clears the current one. All subsequent asset generation will match this style.`,
  );

// Result data schemas

export const generateAssetResultDataSchema = z.object({
  assetStatuses: z.record(z.string(), z.string()),
});

export const generateAssetSetResultDataSchema = generateAssetResultDataSchema;

export type BrainstormInput = z.infer<typeof brainstormSchema>;
export type GenerateAssetInput = z.infer<typeof generateAssetSchema>;
export type GenerateAssetSetInput = z.infer<typeof generateAssetSetSchema>;
export type GenerateCoverArtInput = z.infer<typeof generateCoverArtSchema>;
export type UpdateStyleReferenceInput = z.infer<typeof updateStyleReferenceSchema>;

export type GenerateAssetResultData = z.infer<typeof generateAssetResultDataSchema>;
export type GenerateAssetSetResultData = z.infer<typeof generateAssetSetResultDataSchema>;
