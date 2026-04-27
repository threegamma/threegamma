import type {
  ImageService,
  PhotoOptions,
  ScriptableImageService,
} from "../../sdk/core/services/ImageService";

const PICSUM_BASE = "https://picsum.photos";
const DEFAULT_SIZE = 600;

function buildPicsumUrl(options?: PhotoOptions): string {
  const width = options?.width ?? DEFAULT_SIZE;
  const height = options?.height ?? DEFAULT_SIZE;

  const base = options?.seed
    ? `${PICSUM_BASE}/seed/${encodeURIComponent(options.seed)}/${width}/${height}`
    : `${PICSUM_BASE}/${width}/${height}`;

  const params: string[] = [];
  if (options?.grayscale) params.push("grayscale");
  if (options?.blur != null) params.push(`blur=${Math.min(10, Math.max(1, options.blur))}`);

  return params.length > 0 ? `${base}?${params.join("&")}` : base;
}

export function createImageService(): ImageService {
  return {
    async getPhoto(options?: PhotoOptions): Promise<string> {
      return buildPicsumUrl(options);
    },
  };
}

export function createScriptableImageService(): ScriptableImageService {
  const seedQueue: string[] = [];

  return {
    async getPhoto(options?: PhotoOptions): Promise<string> {
      const seed = seedQueue.length > 0 ? seedQueue.shift()! : options?.seed;
      return buildPicsumUrl({ ...options, seed });
    },
    queueSeed(seed: string): void {
      seedQueue.push(seed);
    },
    clearQueue(): void {
      seedQueue.length = 0;
    },
  };
}

export const noopImages: ImageService = {
  async getPhoto(options?: PhotoOptions): Promise<string> {
    return buildPicsumUrl(options);
  },
};
