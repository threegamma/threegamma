/**
 * Unified prompt rendering system using Handlebars with strongly typed prompt keys
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Handlebars from "handlebars";

// Register helper for JSON stringification
Handlebars.registerHelper("json", (context) => JSON.stringify(context));

// Register helper for equality comparison
Handlebars.registerHelper("eq", (a, b) => a === b);

// Register helper for logical OR
Handlebars.registerHelper("or", (...args) => {
  // Remove the last argument which is the options object
  const values = args.slice(0, -1);
  return values.some(Boolean);
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const templatesDir = path.join(__dirname, "..", "templates");

// Strongly typed prompt keys based on available template files
export type PromptKey = "BOT_COMMUNICATION" | "BOT_ACTION" | "IMAGE_GENERATION";

// Cache compiled templates for performance
const templateCache = new Map<PromptKey, HandlebarsTemplateDelegate>();

/**
 * Render a prompt template with optional arguments
 * Now strongly typed to only accept valid prompt keys
 */
export async function renderPrompt(
  promptName: PromptKey,
  args?: Record<string, unknown>,
): Promise<string> {
  // Check cache first
  let template = templateCache.get(promptName);

  if (!template) {
    // Load and compile template
    const templatePath = path.join(templatesDir, `${promptName}.md`);

    try {
      const templateContent = await fs.readFile(templatePath, "utf-8");
      template = Handlebars.compile(templateContent);
      templateCache.set(promptName, template);
    } catch (error) {
      throw new Error(
        `Failed to load prompt template "${promptName}": ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // Render with args (empty object if not provided)
  return template(args || {});
}

/**
 * Clear template cache (useful for development)
 */
export function clearTemplateCache(): void {
  templateCache.clear();
}

/**
 * Get list of available prompt templates
 */
export async function listPromptTemplates(): Promise<PromptKey[]> {
  try {
    const files = await fs.readdir(templatesDir);
    return files
      .filter((file) => file.endsWith(".md"))
      .map((file) => path.basename(file, ".md")) as PromptKey[];
  } catch (error) {
    throw new Error(
      `Failed to list prompt templates: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
