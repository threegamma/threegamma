import { z } from "zod";

const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/gif"];
const ALLOWED_SOUND_TYPES = ["audio/mpeg", "audio/wav", "audio/ogg", "audio/mp3"];
const ALLOWED_ASSET_TYPES = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_SOUND_TYPES];

// Asset type enum
export const ASSET_TYPE_SCHEMA = z.enum(["image", "sound"]);

// Asset category enum
export const ASSET_CATEGORY_SCHEMA = z.enum(["in_game", "sticker"]);

// Asset schemas
export const ASSET_SCHEMA = z.object({
  id: z.number(),
  gameId: z.number(),
  gameVersionId: z.number(),
  slug: z.string(),
  url: z.string(),
  mimeType: z.string(),
  assetType: ASSET_TYPE_SCHEMA,
  category: ASSET_CATEGORY_SCHEMA,
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const ASSET_SET_ITEM_SCHEMA = z.object({
  slug: z.string(),
  signedUrl: z.string(),
});

export const ASSET_SET_SCHEMA = z.object({
  id: z.number(),
  name: z.string(),
  items: z.array(ASSET_SET_ITEM_SCHEMA),
});

// List assets
export const LIST_ASSETS_INPUT_SCHEMA = z.object({
  gameVersionId: z.number(),
});

export const LIST_ASSETS_RESPONSE_SCHEMA = z.object({
  assets: z.array(ASSET_SCHEMA),
});

// Get assets for game
export const GET_ASSETS_FOR_GAME_INPUT_SCHEMA = z.object({
  gameVersionId: z.number(),
});

export const GAME_ASSETS_STATUS_SCHEMA = z.enum(["not_defined", "empty", "has_assets"]);

export const GET_ASSETS_FOR_GAME_RESPONSE_SCHEMA = z.object({
  requiredSlugs: z.array(z.string()),
  requiredAssetTypes: z.record(z.string(), ASSET_TYPE_SCHEMA).optional(), // Map of slug -> type
  assets: z.array(ASSET_SCHEMA),
  assetSets: z.array(ASSET_SET_SCHEMA),
  gameAssetsStatus: GAME_ASSETS_STATUS_SCHEMA,
});

// Generate upload URL
export const GENERATE_UPLOAD_URL_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  slug: z.string().min(1).max(255),
  contentType: z.string().refine((type) => ALLOWED_ASSET_TYPES.includes(type), {
    message: "Only image files (PNG, JPEG, JPG, GIF) and audio files (MP3, WAV, OGG) are allowed",
  }),
});

export const GENERATE_UPLOAD_URL_RESPONSE_SCHEMA = z.object({
  uploadUrl: z.string(),
  assetUrl: z.string(),
  gameVersionId: z.number(),
});

// Confirm upload
export const CONFIRM_UPLOAD_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  gameVersionId: z.number(),
  slug: z.string(),
  url: z.string(),
  mimeType: z.string(),
  category: ASSET_CATEGORY_SCHEMA.optional().default("in_game"),
});

export const CONFIRM_UPLOAD_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  asset: ASSET_SCHEMA,
});

// Delete asset
export const DELETE_ASSET_INPUT_SCHEMA = z.object({
  assetId: z.number(),
});

export const DELETE_ASSET_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  message: z.string(),
});

// Generate assets with AI
export const GENERATE_ASSETS_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  assets: z
    .array(
      z.object({
        slug: z.string().min(1).max(255),
        description: z.string().min(1).max(1000),
        artStyle: z.string().optional(),
        transparent: z.boolean().optional(),
      }),
    )
    .min(1, "At least one asset must be provided")
    .max(
      100,
      "We only generate 100 assets at a time. Please submit your request in batches to be generated.",
    ),
  generateCoverImage: z.boolean().optional(),
  coverImageArtStyle: z.string().optional(),
});

export const GENERATE_ASSETS_RESPONSE_SCHEMA = z.object({
  jobId: z.number(),
  message: z.string(),
  totalAssets: z.number(),
});

// Get active asset generation job
export const GET_ACTIVE_ASSET_JOB_INPUT_SCHEMA = z.object({
  gameId: z.number(),
});

export const GET_ACTIVE_ASSET_JOB_RESPONSE_SCHEMA = z
  .object({
    id: z.number(),
    status: z.string(),
    createdAt: z.string(),
    progress: z.number().nullable(),
  })
  .nullable();

// Type exports
export type AssetType = z.infer<typeof ASSET_TYPE_SCHEMA>;
export type AssetCategory = z.infer<typeof ASSET_CATEGORY_SCHEMA>;
export type Asset = z.infer<typeof ASSET_SCHEMA>;
export type AssetSetItem = z.infer<typeof ASSET_SET_ITEM_SCHEMA>;
export type AssetSet = z.infer<typeof ASSET_SET_SCHEMA>;
export type GameAssetsStatus = z.infer<typeof GAME_ASSETS_STATUS_SCHEMA>;
export type ListAssetsInput = z.infer<typeof LIST_ASSETS_INPUT_SCHEMA>;
export type ListAssetsResponse = z.infer<typeof LIST_ASSETS_RESPONSE_SCHEMA>;
export type GetAssetsForGameInput = z.infer<typeof GET_ASSETS_FOR_GAME_INPUT_SCHEMA>;
export type GetAssetsForGameResponse = z.infer<typeof GET_ASSETS_FOR_GAME_RESPONSE_SCHEMA>;
export type GenerateUploadUrlInput = z.infer<typeof GENERATE_UPLOAD_URL_INPUT_SCHEMA>;
export type GenerateUploadUrlResponse = z.infer<typeof GENERATE_UPLOAD_URL_RESPONSE_SCHEMA>;
export type ConfirmUploadInput = z.infer<typeof CONFIRM_UPLOAD_INPUT_SCHEMA>;
export type ConfirmUploadResponse = z.infer<typeof CONFIRM_UPLOAD_RESPONSE_SCHEMA>;
export type DeleteAssetInput = z.infer<typeof DELETE_ASSET_INPUT_SCHEMA>;
export type DeleteAssetResponse = z.infer<typeof DELETE_ASSET_RESPONSE_SCHEMA>;
export type GenerateAssetsInput = z.infer<typeof GENERATE_ASSETS_INPUT_SCHEMA>;
export type GenerateAssetsResponse = z.infer<typeof GENERATE_ASSETS_RESPONSE_SCHEMA>;
export type GetActiveAssetJobInput = z.infer<typeof GET_ACTIVE_ASSET_JOB_INPUT_SCHEMA>;
export type GetActiveAssetJobResponse = z.infer<typeof GET_ACTIVE_ASSET_JOB_RESPONSE_SCHEMA>;
