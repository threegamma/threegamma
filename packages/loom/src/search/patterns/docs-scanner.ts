import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Scans AGENTS.md files for ## and ### section headings.
 * Returns a set of all section titles found.
 */
export function scanAgentsMdSections(sdkDir: string): Set<string> {
  const sections = new Set<string>();
  const mdFiles = findAgentsMdFiles(sdkDir);

  for (const filePath of mdFiles) {
    const content = fs.readFileSync(filePath, "utf-8");
    const headingRegex = /^#{2,3}\s+(.+)$/gm;

    let match = headingRegex.exec(content);
    while (match !== null) {
      sections.add(match[1].trim());
      match = headingRegex.exec(content);
    }
  }

  return sections;
}

function findAgentsMdFiles(dir: string): string[] {
  const results: string[] = [];

  function walk(currentDir: string): void {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory() && entry.name !== "node_modules" && entry.name !== "dist") {
        walk(fullPath);
      } else if (entry.name === "AGENTS.md") {
        results.push(fullPath);
      }
    }
  }

  walk(dir);
  return results;
}
