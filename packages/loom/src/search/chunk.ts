import { Project } from "ts-morph";

export type ChunkType = "sdk" | "games";

export type ChunkKind = "function" | "class" | "interface" | "type" | "const" | "section";

export interface ChunkMetadata {
  name: string;
  kind: ChunkKind;
  signature: string;
  description?: string;
  lineStart: number;
  lineEnd: number;
}

export interface Chunk {
  id: string;
  content: string;
  contextPrefix?: string;
  file: string;
  type: ChunkType;
  embedding?: number[];
  metadata?: ChunkMetadata;
}

export type EmbeddedChunk = Chunk & { embedding: number[] };

export type ScoredChunk = Omit<Chunk, "embedding"> & { score: number };

export interface SearchIndex {
  builtAt: string;
  model: string;
  sourceHash: string;
  chunks: EmbeddedChunk[];
}

export interface SearchOptions {
  limit?: number;
  type?: ChunkType;
  excludePatterns?: string[];
  rerank?: boolean;
}

interface JsDocNode {
  getJsDocs?: () => Array<{ getDescription: () => string }>;
}

/** Extract JSDoc description from an AST node */
function getJsDocDescription(node: JsDocNode): string | undefined {
  const jsDocs = node.getJsDocs?.();
  if (!jsDocs || jsDocs.length === 0) return undefined;
  const description = jsDocs[0].getDescription().trim();
  return description || undefined;
}

/** Chunk markdown by ## and ### headers with rich metadata for search */
export function chunkMarkdown(content: string, file: string): Chunk[] {
  const chunks: Chunk[] = [];

  // Determine type from file path
  const type: ChunkType = file.startsWith("sdk/") ? "sdk" : "games";

  // Track parent ## heading for context
  let currentH2 = "";

  // Split by ## or ### headers, keeping the header with content
  const sections = content.split(/^(?=#{2,3} )/m).filter((s) => s.trim());

  for (let i = 0; i < sections.length; i++) {
    const section = sections[i].trim();
    if (!section) continue;

    // Extract heading level and title
    const titleMatch = section.match(/^(#{2,3})\s+(.+)/);
    if (!titleMatch) {
      // No heading found, use fallback
      chunks.push({
        id: `${file}:section-${i}`,
        content: section,
        file,
        type,
      });
      continue;
    }

    const level = titleMatch[1].length;
    const title = titleMatch[2];
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    // Update parent heading context for ## headers
    if (level === 2) currentH2 = title;

    // Extract first non-empty, non-table, non-code paragraph as description
    const lines = section.split("\n").slice(1);
    const firstParagraph = lines.find(
      (l) => l.trim() && !l.trim().startsWith("|") && !l.trim().startsWith("```"),
    );

    chunks.push({
      id: `${file}:${slug}`,
      content: section,
      contextPrefix: level === 3 && currentH2 ? `## ${currentH2}` : undefined,
      file,
      type,
      metadata: {
        name: title,
        kind: "section",
        signature: level === 3 && currentH2 ? `${currentH2} > ${title}` : title,
        description: firstParagraph?.trim(),
        lineStart: 0,
        lineEnd: 0,
      },
    });
  }

  return chunks;
}

/** Chunk TypeScript file by export declarations using AST parsing (preserving JSDoc) */
export function chunkTypeScript(
  content: string,
  file: string,
  chunkType: ChunkType = "sdk",
): Chunk[] {
  const chunks: Chunk[] = [];
  const project = new Project({ useInMemoryFileSystem: true });
  const tempFileName = file.endsWith(".tsx") ? "temp.tsx" : "temp.ts";
  const sourceFile = project.createSourceFile(tempFileName, content);

  // Extract imports as shared context for all chunks
  const imports = sourceFile
    .getImportDeclarations()
    .map((i) => i.getText())
    .join("\n");

  const contextPrefix = imports || undefined;

  // Exported functions
  for (const fn of sourceFile.getFunctions()) {
    if (!fn.isExported()) continue;
    const name = fn.getName() ?? "anonymous";
    const signature =
      fn.getSignature()?.getDeclaration().getText() ?? fn.getText().split("{")[0].trim();
    chunks.push({
      id: `${file}:${name}:L${fn.getStartLineNumber()}`,
      content: fn.getFullText().trim(),
      contextPrefix,
      file,
      type: chunkType,
      metadata: {
        name,
        kind: "function",
        signature,
        description: getJsDocDescription(fn),
        lineStart: fn.getStartLineNumber(),
        lineEnd: fn.getEndLineNumber(),
      },
    });
  }

  // Exported classes (including Phase implementations)
  for (const cls of sourceFile.getClasses()) {
    if (!cls.isExported()) continue;
    const name = cls.getName() ?? "anonymous";
    const extendsClause = cls.getExtends()?.getText() ?? "";
    const signature = extendsClause ? `class ${name} extends ${extendsClause}` : `class ${name}`;
    chunks.push({
      id: `${file}:${name}:L${cls.getStartLineNumber()}`,
      content: cls.getFullText().trim(),
      contextPrefix,
      file,
      type: chunkType,
      metadata: {
        name,
        kind: "class",
        signature,
        description: getJsDocDescription(cls),
        lineStart: cls.getStartLineNumber(),
        lineEnd: cls.getEndLineNumber(),
      },
    });
  }

  // Exported interfaces
  for (const iface of sourceFile.getInterfaces()) {
    if (!iface.isExported()) continue;
    const name = iface.getName();
    chunks.push({
      id: `${file}:${name}:L${iface.getStartLineNumber()}`,
      content: iface.getFullText().trim(),
      contextPrefix,
      file,
      type: chunkType,
      metadata: {
        name,
        kind: "interface",
        signature: `interface ${name}`,
        description: getJsDocDescription(iface),
        lineStart: iface.getStartLineNumber(),
        lineEnd: iface.getEndLineNumber(),
      },
    });
  }

  // Exported type aliases
  for (const typeAlias of sourceFile.getTypeAliases()) {
    if (!typeAlias.isExported()) continue;
    const name = typeAlias.getName();
    chunks.push({
      id: `${file}:${name}:L${typeAlias.getStartLineNumber()}`,
      content: typeAlias.getFullText().trim(),
      contextPrefix,
      file,
      type: chunkType,
      metadata: {
        name,
        kind: "type",
        signature: `type ${name}`,
        description: getJsDocDescription(typeAlias),
        lineStart: typeAlias.getStartLineNumber(),
        lineEnd: typeAlias.getEndLineNumber(),
      },
    });
  }

  // Exported const/let (e.g., export const myGame: Game = {...})
  for (const varStatement of sourceFile.getVariableStatements()) {
    if (!varStatement.isExported()) continue;
    const description = getJsDocDescription(varStatement);
    for (const decl of varStatement.getDeclarations()) {
      const name = decl.getName();
      chunks.push({
        id: `${file}:${name}:L${varStatement.getStartLineNumber()}`,
        content: varStatement.getFullText().trim(),
        contextPrefix,
        file,
        type: chunkType,
        metadata: {
          name,
          kind: "const",
          signature: `const ${name}`,
          description,
          lineStart: varStatement.getStartLineNumber(),
          lineEnd: varStatement.getEndLineNumber(),
        },
      });
    }
  }

  // Fallback if nothing found - use whole file as single chunk
  if (chunks.length === 0) {
    chunks.push({
      id: `${file}:full`,
      content,
      file,
      type: chunkType,
    });
  }

  return chunks;
}
