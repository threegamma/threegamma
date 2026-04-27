import { GAME_DIR, type ToolContext } from "@fifth-door/agent-tools";
import { logger } from "@fifth-door/logger";
import type { AssetDeclaration, AssetPatch } from "./pm";

const ASSETS_FILE = `${GAME_DIR}/assets.ts`;

function buildAssetsFileContent(images: AssetDeclaration[], soundSets: string[]): string {
  const imageEntries = images
    .map(
      (img) =>
        `  ${JSON.stringify(img.slug)}: { description: ${JSON.stringify(img.description)} },`,
    )
    .join("\n");

  const soundSetEntries = soundSets.map((s) => `  ${JSON.stringify(s)},`).join("\n");

  return `export const IMAGES = {\n${imageEntries}\n} as const;\n\nexport const SOUND_SETS = [\n${soundSetEntries}\n] as const;\n`;
}

export async function writeAssetsFile(
  ctx: ToolContext,
  images: AssetDeclaration[],
  soundSets: string[],
): Promise<void> {
  const content = buildAssetsFileContent(images, soundSets);
  await ctx.sandbox.writeFile(ASSETS_FILE, content);
  logger.info("Wrote assets.ts to sandbox", {
    imageCount: images.length,
    soundSetCount: soundSets.length,
  });
}

export async function readAssetsFile(ctx: ToolContext): Promise<AssetDeclaration[]> {
  try {
    const content = await ctx.sandbox.readFile(ASSETS_FILE);
    const images: AssetDeclaration[] = [];
    const regex = /"([^"]+)":\s*\{\s*description:\s*"([^"]+)"\s*\}/g;
    for (let match = regex.exec(content); match !== null; match = regex.exec(content)) {
      images.push({ slug: match[1], description: match[2] });
    }
    return images;
  } catch {
    return [];
  }
}

export function applyAssetPatch(
  existing: AssetDeclaration[],
  patch: AssetPatch,
): { images: AssetDeclaration[]; toGenerate: AssetDeclaration[] } {
  const map = new Map(existing.map((a) => [a.slug, a]));
  const toGenerate: AssetDeclaration[] = [];

  if (patch.remove) {
    for (const slug of patch.remove) {
      map.delete(slug);
    }
  }

  if (patch.update) {
    for (const asset of patch.update) {
      map.set(asset.slug, asset);
      toGenerate.push(asset);
    }
  }

  if (patch.add) {
    for (const asset of patch.add) {
      map.set(asset.slug, asset);
      toGenerate.push(asset);
    }
  }

  return { images: [...map.values()], toGenerate };
}
