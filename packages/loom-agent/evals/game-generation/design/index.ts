import { logger } from "@fifth-door/logger";
import type { FaithfulnessOutput } from "../faithfulness";
import { judgeDesign } from "./judge";
import { type DesignOutput, DIMENSIONS } from "./types";

export async function runDesignScoring(
  faithfulness: FaithfulnessOutput,
  gameDescription: string,
  spec: string,
): Promise<DesignOutput> {
  const coreScenario = faithfulness.scenarios.find((s) => s.isCoreGameplay);

  if (!coreScenario) {
    logger.warn("No scenario tagged as core gameplay, falling back to first scenario");
  }

  const MAX_SCREENSHOTS = 10;
  const allScreenshots = (coreScenario ?? faithfulness.scenarios[0])?.screenshots ?? [];
  const screenshots = allScreenshots.slice(0, MAX_SCREENSHOTS);

  if (screenshots.length === 0) {
    logger.warn("No screenshots found for design scoring");
    return emptyOutput();
  }

  try {
    const dimensions = await judgeDesign(screenshots, gameDescription, spec);
    const scores = DIMENSIONS.map((d) => dimensions[d].score);
    const score = scores.reduce((a, b) => a + b, 0) / scores.length / 10;

    logger.info("Design scoring complete", {
      score: score.toFixed(2),
      screenshotCount: screenshots.length,
      totalAvailable: allScreenshots.length,
      dimensions: Object.fromEntries(DIMENSIONS.map((d) => [d, dimensions[d].score])),
    });

    return { score, dimensions, screenshotCount: screenshots.length };
  } catch (err) {
    logger.error("Design scoring failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return emptyOutput();
  }
}

function emptyOutput(): DesignOutput {
  const dimensions = Object.fromEntries(
    DIMENSIONS.map((d) => [d, { score: 0, reasoning: "skipped" }]),
  ) as DesignOutput["dimensions"];
  return { score: 0, dimensions, screenshotCount: 0 };
}

export type { DesignOutput } from "./types";
