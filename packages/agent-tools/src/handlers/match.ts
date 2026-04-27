import type { SetupMatchWithParametersInput } from "../schemas/match";
import type { ToolResult } from "../types";

export async function setupMatchWithParameters(
  input: SetupMatchWithParametersInput,
): Promise<ToolResult> {
  const params: string[] = [];

  if (input.targetDate) {
    params.push(`date: ${input.targetDate}`);
  }
  if (input.playerCount !== undefined) {
    params.push(`players: ${input.playerCount}`);
  }

  return {
    success: true,
    message: `Playtest configured with ${params.join(", ")}. The preview will restart with these settings.`,
    matchConfigEvent: {
      type: "setup_match_parameters",
      data: { targetDate: input.targetDate, playerCount: input.playerCount },
      timestamp: new Date().toISOString(),
    },
  };
}
