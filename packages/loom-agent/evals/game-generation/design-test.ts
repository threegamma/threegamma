import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import { initLogger } from "braintrust";
import { judgeDesign } from "./design/judge";
import { DIMENSIONS } from "./design/types";
import type { Screenshot } from "./faithfulness";

initLogger({
  projectName: "design-scorer",
  apiKey: process.env.BRAINTRUST_API_KEY,
});

const GAME_SLUG = process.env.TEST_GAME ?? "crazy8s";
const MAX_SCREENSHOTS = Number(process.env.MAX_SCREENSHOTS ?? "10");

async function main() {
  const root = await findWorkspaceRoot();
  const dir = join(root, "tmp/loom/faithfulness-test", GAME_SLUG);

  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".png"))
    .sort()
    .slice(0, MAX_SCREENSHOTS);

  if (files.length === 0) {
    console.error(`No screenshots found in ${dir}`);
    process.exit(1);
  }

  const screenshots: Screenshot[] = files.map((f) => ({
    label: f.replace(".png", ""),
    playerId: 1,
    base64: readFileSync(join(dir, f)).toString("base64"),
  }));

  console.log(`Judging ${screenshots.length} screenshots from ${dir}`);
  console.log(`  ${files.join("\n  ")}\n`);

  const description = `build me a ${GAME_SLUG} game`;
  const spec = "(no spec available — judge from screenshots only)";

  const dimensions = await judgeDesign(screenshots, description, spec);

  for (const dim of DIMENSIONS) {
    const { score, reasoning } = dimensions[dim];
    console.log(`${dim}: ${score}/10`);
    console.log(`  ${reasoning}\n`);
  }

  const scores = DIMENSIONS.map((d) => dimensions[d].score);
  const overall = scores.reduce((a, b) => a + b, 0) / scores.length / 10;
  console.log(`Overall: ${(overall * 100).toFixed(0)}%`);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
