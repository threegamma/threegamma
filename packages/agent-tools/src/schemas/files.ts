import { z } from "zod";

export const listFilesSchema = z
  .object({
    path: z
      .string()
      .describe(
        'Workspace-relative directory path to list (e.g. "game", "loom/src/games"). Do not use absolute paths.',
      ),
  })
  .describe(
    `List files in a directory.

For directories under \`game/\` (your own work), use freely.
For exploring \`loom/\` (SDK source and example games), prefer \`search\` first — it returns relevant code chunks directly. Only fall back to \`listFiles\` on \`loom/\` if a focused \`search\` returned nothing useful for your query.`,
  );

export const readFileSchema = z
  .object({
    path: z
      .string()
      .describe(
        'Workspace-relative file path to read (e.g. "game/index.ts", "loom/src/sdk/Phase.ts"). Do not use absolute paths.',
      ),
  })
  .describe(
    `Read a file's contents.

For files under \`game/\` (your own work), use freely.
For SDK types, helpers, or example game code under \`loom/\`, prefer \`search\` first — it surfaces the relevant snippet without you needing to know the path. Only fall back to \`readFile\` on \`loom/\` if a focused \`search\` returned nothing useful for your query.`,
  );

export const writeFileSchema = z
  .object({
    path: z
      .string()
      .describe(
        'Workspace-relative path to write (e.g. "game/helpers.ts"). Do not use absolute paths.',
      ),
    content: z.string().describe("Content to write"),
  })
  .describe("Write or create a file. After writing, run compile to verify.");

export const editFileSchema = z
  .object({
    path: z
      .string()
      .describe(
        'Workspace-relative file path to edit (e.g. "game/phases.ts"). Do not use absolute paths.',
      ),
    diff: z.string().describe(`One or more SEARCH/REPLACE blocks following this exact format:
------- SEARCH
[Exact content to find]
=======
[Content to replace with]
+++++++ REPLACE

Multiple blocks can be provided for multiple edits.
Empty SEARCH block means replace entire file. Empty REPLACE block means delete the section.`),
  })
  .describe(`Edit sections of an existing file using SEARCH/REPLACE blocks. After finishing editing, run compile to verify.

Critical rules:
1. SEARCH content must match the file section EXACTLY (whitespace, indentation, comments)
2. SEARCH/REPLACE blocks only replace the FIRST match occurrence
3. Use multiple blocks for multiple changes, listed in order they appear in file
4. Keep blocks concise - just enough context to uniquely match
5. To move code: use two blocks (delete from original + insert at new location)
6. To delete code: use empty REPLACE section`);

export const deleteFileSchema = z
  .object({
    path: z
      .string()
      .describe(
        'Workspace-relative path to delete (e.g. "game/old.ts"). Do not use absolute paths.',
      ),
  })
  .describe("Delete a file from the workspace.");

export const bashSchema = z
  .object({
    command: z
      .string()
      .describe(
        'Shell command to execute in the E2B sandbox (e.g. "cd game && npx tsc --noEmit").',
      ),
  })
  .describe("Execute a shell command in the sandbox.");

export const grepSchema = z
  .object({
    pattern: z.string().describe("Pattern to search for"),
    path: z
      .string()
      .default("game")
      .describe(
        'Workspace-relative directory or file path to search in (e.g. "game", "loom/src/sdk"). Do not use absolute paths.',
      ),
  })
  .describe("Search for text in files.");

// Result data schemas

export const listFilesResultDataSchema = z.object({
  files: z.string(),
});

export const readFileResultDataSchema = z.object({
  content: z.string(),
});

export const writeFileResultDataSchema = z.object({
  path: z.string(),
  lineCount: z.number(),
  charCount: z.number(),
});

export const deleteFileResultDataSchema = z.object({
  deleted: z.string(),
});

export const bashResultDataSchema = z.object({
  stdout: z.string(),
  stderr: z.string(),
  exitCode: z.number(),
});

export const grepResultDataSchema = z.object({
  matches: z.string(),
});

export type ListFilesInput = z.infer<typeof listFilesSchema>;
export type ReadFileInput = z.infer<typeof readFileSchema>;
export type WriteFileInput = z.infer<typeof writeFileSchema>;
export type EditFileInput = z.infer<typeof editFileSchema>;
export type DeleteFileInput = z.infer<typeof deleteFileSchema>;
export type BashInput = z.infer<typeof bashSchema>;
export type GrepInput = z.infer<typeof grepSchema>;

export type ListFilesResultData = z.infer<typeof listFilesResultDataSchema>;
export type ReadFileResultData = z.infer<typeof readFileResultDataSchema>;
export type WriteFileResultData = z.infer<typeof writeFileResultDataSchema>;
export type DeleteFileResultData = z.infer<typeof deleteFileResultDataSchema>;
export type BashResultData = z.infer<typeof bashResultDataSchema>;
export type GrepResultData = z.infer<typeof grepResultDataSchema>;
