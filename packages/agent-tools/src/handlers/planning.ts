import { type LoadSkillResult, loadSkills as resolveSkills } from "@fifth-door/knowledge-base";
import type {
  LoadSkillsInput,
  RespondInput,
  SubmitEditInput,
  SubmitPlanInput,
} from "../schemas/planning";
import type { ToolResult } from "../types";

export function formatSkillResults(results: LoadSkillResult[]): string {
  const parts: string[] = ["# Loaded skills", ""];
  for (const r of results) {
    if (r.found && r.body) {
      parts.push(`## ${r.slug}`, "", r.body, "");
    } else {
      parts.push(`## ${r.slug} — not found`, "");
      parts.push(
        "No skill with this slug exists. Check the master index in the system prompt for available slugs.",
        "",
      );
    }
  }
  return parts.join("\n");
}

export async function loadSkills(input: LoadSkillsInput, _ctx: unknown): Promise<ToolResult> {
  const results = resolveSkills(input.slugs);
  return {
    success: true,
    message: formatSkillResults(results),
  };
}

export async function submitPlan(input: SubmitPlanInput): Promise<ToolResult> {
  return {
    success: true,
    message: "Plan submitted.",
    data: input,
  };
}

export async function submitEdit(input: SubmitEditInput): Promise<ToolResult> {
  return {
    success: true,
    message: "Edit submitted.",
    data: input,
  };
}

export async function respond(input: RespondInput): Promise<ToolResult> {
  return {
    success: true,
    message: input.message,
    data: input,
  };
}
