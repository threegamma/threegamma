import { logger } from "@fifth-door/logger";
import type {
  BashInput,
  BashResultData,
  DeleteFileInput,
  DeleteFileResultData,
  EditFileInput,
  GrepInput,
  GrepResultData,
  ListFilesInput,
  ListFilesResultData,
  ReadFileInput,
  ReadFileResultData,
  WriteFileInput,
  WriteFileResultData,
} from "../schemas/files";
import type { ToolContext, ToolResult } from "../types";
import { applyDiffBlocks, SEARCH_BLOCK_START } from "../utils/applyDiffBlocks";

export async function listFiles(input: ListFilesInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const entries = await ctx.sandbox.listFiles(input.path);
    return {
      success: true,
      message: "Directory listing retrieved",
      data: { files: entries.join("\n") } satisfies ListFilesResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error listing files: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function readFile(input: ReadFileInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const content = await ctx.sandbox.readFile(input.path);
    const lines = content.split("\n");

    return {
      success: true,
      message: `File read successfully (${lines.length} lines, ${content.length} chars)`,
      data: { content } satisfies ReadFileResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error reading file: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function writeFile(input: WriteFileInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    // Fix double-escaped content from LLM
    let content = input.content;
    if (!content.includes("\n") && content.includes("\\n")) {
      logger.warn("Unescaping double-escaped content", { path: input.path });
      content = content
        .replace(/\\n/g, "\n")
        .replace(/\\t/g, "\t")
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, "\\");
    }

    const lines = content.split("\n");
    await ctx.sandbox.writeFile(input.path, content);

    return {
      success: true,
      message: `File written successfully (${lines.length} lines, ${content.length} chars)`,
      data: {
        path: input.path,
        lineCount: lines.length,
        charCount: content.length,
      } satisfies WriteFileResultData,
      diff: `+++ ${input.path}`,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error writing file: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function editFile(input: EditFileInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const currentContent = await ctx.sandbox.readFile(input.path);

    let newContent: string;
    try {
      newContent = applyDiffBlocks(input.diff, currentContent);
    } catch (error) {
      return {
        success: false,
        message: `Failed to apply diff: ${error instanceof Error ? error.message : "Unknown error"}\n\nPlease check your SEARCH blocks and ensure they match content in the file.`,
      };
    }

    await ctx.sandbox.writeFile(input.path, newContent);

    const numEdits = input.diff.split(SEARCH_BLOCK_START).length - 1;

    return {
      success: true,
      message: `Successfully applied ${numEdits} edit(s) to ${input.path}`,
      diff: `~~~ ${input.path}`,
    };
  } catch (error) {
    return {
      success: false,
      message: `Failed to edit file: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}

export async function deleteFile(input: DeleteFileInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    await ctx.sandbox.deleteFile(input.path);

    return {
      success: true,
      message: "File deleted successfully",
      data: { deleted: input.path } satisfies DeleteFileResultData,
      diff: `--- ${input.path}`,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error deleting file: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function bash(input: BashInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const result = await ctx.sandbox.executeCommand(input.command);
    return {
      success: result.exitCode === 0,
      message:
        result.exitCode === 0
          ? "Command executed successfully"
          : `Command failed with exit code ${result.exitCode}`,
      data: {
        stdout: result.stdout,
        stderr: result.stderr,
        exitCode: result.exitCode,
      } satisfies BashResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error executing command: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function grep(input: GrepInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const result = await ctx.sandbox.grep(input.pattern, input.path);
    return {
      success: true,
      message: "Search completed",
      data: { matches: result.stdout } satisfies GrepResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error searching: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
