import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzePatterns } from "../src/search/patterns";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOOM_SRC = path.resolve(__dirname, "../src");
const COVERAGE_MD = path.resolve(__dirname, "../COVERAGE.md");
const COVERAGE_CSV = path.resolve(__dirname, "../COVERAGE.csv");

const writeFlag = process.argv.includes("--write");
const csvFlag = process.argv.includes("--csv");

const { matrix, searchChunks, terminalOutput, markdownOutput, csvOutput } =
  analyzePatterns(LOOM_SRC);

console.log(`Scanning ${matrix.games.length} games with ${matrix.detectors.length} detectors...\n`);
console.log(terminalOutput);
console.log(`\n${searchChunks.length} synthetic search entries available for index.`);

if (writeFlag) {
  fs.writeFileSync(COVERAGE_MD, markdownOutput);
  console.log(`\nWritten: ${COVERAGE_MD}`);
}

if (csvFlag) {
  fs.writeFileSync(COVERAGE_CSV, csvOutput);
  console.log(`\nWritten: ${COVERAGE_CSV}`);
}
