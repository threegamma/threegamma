import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { logger } from "@fifth-door/logger";

export type SkillLayer = "archetype" | "primitive";

export interface Skill {
  slug: string;
  layer: SkillLayer;
  name: string;
  triggers: string[];
  relatedSkills: string[];
  body: string;
}

export interface LoadSkillResult {
  slug: string;
  found: boolean;
  body?: string;
}

const SKILLS_DIR = dirname(fileURLToPath(import.meta.url));
const LAYER_DIRS: Record<SkillLayer, string> = {
  archetype: "archetypes",
  primitive: "primitives",
};

const FRONTMATTER_DELIMITER = "---";

interface ParsedSkill {
  frontmatter: Record<string, string | string[]>;
  body: string;
}

function parseSkillFile(content: string, file: string): ParsedSkill {
  const lines = content.split("\n");
  if (lines[0].trim() !== FRONTMATTER_DELIMITER) {
    throw new Error(`Skill ${file} is missing frontmatter (must start with ---)`);
  }

  const frontmatter: Record<string, string | string[]> = {};
  let bodyStart = -1;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === FRONTMATTER_DELIMITER) {
      bodyStart = i + 1;
      break;
    }
    const match = line.match(/^([a-zA-Z][a-zA-Z0-9]*):\s*(.*)$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    const value = rawValue.trim();
    if (value.startsWith("[") && value.endsWith("]")) {
      const inner = value.slice(1, -1).trim();
      frontmatter[key] = inner.length === 0 ? [] : inner.split(",").map((s) => s.trim());
    } else {
      frontmatter[key] = value;
    }
  }

  if (bodyStart === -1) {
    throw new Error(`Skill ${file} has unterminated frontmatter`);
  }

  return { frontmatter, body: lines.slice(bodyStart).join("\n").trim() };
}

function loadLayer(layer: SkillLayer): Skill[] {
  const layerDir = join(SKILLS_DIR, LAYER_DIRS[layer]);
  let files: string[];
  try {
    files = readdirSync(layerDir).filter((f) => f.endsWith(".md"));
  } catch (err) {
    logger.warn("Skills layer directory not found", {
      layer,
      dir: layerDir,
      error: err instanceof Error ? err.message : String(err),
    });
    return [];
  }

  const skills: Skill[] = [];
  for (const file of files) {
    const path = join(layerDir, file);
    const content = readFileSync(path, "utf8");
    const { frontmatter, body } = parseSkillFile(content, file);

    const slug = frontmatter.slug;
    const name = frontmatter.name;
    const triggers = frontmatter.triggers ?? [];
    const relatedSkills = frontmatter.relatedSkills ?? [];

    if (typeof slug !== "string" || !slug) {
      throw new Error(`Skill ${file} missing required frontmatter: slug`);
    }
    if (typeof name !== "string" || !name) {
      throw new Error(`Skill ${file} missing required frontmatter: name`);
    }
    if (!Array.isArray(triggers)) {
      throw new Error(`Skill ${file} frontmatter 'triggers' must be an array`);
    }
    if (!Array.isArray(relatedSkills)) {
      throw new Error(`Skill ${file} frontmatter 'relatedSkills' must be an array`);
    }

    skills.push({ slug, layer, name, triggers, relatedSkills, body });
  }
  return skills;
}

function buildRegistry(): Map<string, Skill> {
  const all = [...loadLayer("archetype"), ...loadLayer("primitive")];
  const registry = new Map<string, Skill>();
  for (const skill of all) {
    if (registry.has(skill.slug)) {
      throw new Error(`Duplicate skill slug: ${skill.slug}`);
    }
    registry.set(skill.slug, skill);
  }
  for (const skill of all) {
    for (const related of skill.relatedSkills) {
      if (!registry.has(related)) {
        logger.warn("Skill references unknown relatedSkill", {
          slug: skill.slug,
          related,
        });
      }
    }
  }
  return registry;
}

const REGISTRY: Map<string, Skill> = buildRegistry();

/** Number of skills registered. */
export function skillCount(): number {
  return REGISTRY.size;
}

/**
 * Master index for injection into the PM system prompt. Groups skills by layer
 * with one line per skill: slug, name, and trigger phrases.
 */
export function buildSkillIndex(): string {
  const byLayer: Record<SkillLayer, Skill[]> = { archetype: [], primitive: [] };
  for (const skill of REGISTRY.values()) {
    byLayer[skill.layer].push(skill);
  }
  for (const layer of Object.keys(byLayer) as SkillLayer[]) {
    byLayer[layer].sort((a, b) => a.slug.localeCompare(b.slug));
  }

  const formatSkill = (s: Skill) => {
    const triggers = s.triggers.length > 0 ? ` — triggers: ${s.triggers.join(", ")}` : "";
    const related =
      s.relatedSkills.length > 0 ? ` — pairs with: ${s.relatedSkills.join(", ")}` : "";
    return `- \`${s.slug}\` · ${s.name}${triggers}${related}`;
  };

  const sections: string[] = [];
  if (byLayer.archetype.length > 0) {
    sections.push("## Archetype skills (game shape)");
    sections.push(byLayer.archetype.map(formatSkill).join("\n"));
  }
  if (byLayer.primitive.length > 0) {
    sections.push("## Primitive skills (cross-cutting design concepts)");
    sections.push(byLayer.primitive.map(formatSkill).join("\n"));
  }
  return sections.join("\n\n");
}

/**
 * Resolve a batch of skill slugs for the loadSkills tool. Missing slugs are
 * returned with `found: false` so the PM can see its mistake and retry.
 */
export function loadSkills(slugs: string[]): LoadSkillResult[] {
  return slugs.map((slug) => {
    const skill = REGISTRY.get(slug);
    if (!skill) return { slug, found: false };
    return { slug, found: true, body: skill.body };
  });
}
