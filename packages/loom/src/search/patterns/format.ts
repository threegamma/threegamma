import type { GameAnalyzer } from "./game-analyzer";
import type { PatternDetector } from "./types";

export interface MatrixResult {
  games: GameAnalyzer[];
  detectors: PatternDetector[];
  /** matrix[detectorIndex][gameIndex] = true if pattern detected */
  matrix: boolean[][];
  /** Whether each detector has a searchEntry defined */
  hasSearchEntry: boolean[];
  /** Whether each detector's agentsMdSection was found */
  hasDocsSection: boolean[];
}

export function buildMatrix(
  games: GameAnalyzer[],
  detectors: PatternDetector[],
  agentsMdSections: Set<string>,
): MatrixResult {
  const matrix: boolean[][] = [];
  const hasSearchEntry: boolean[] = [];
  const hasDocsSection: boolean[] = [];

  for (const detector of detectors) {
    const row: boolean[] = [];
    for (const game of games) {
      row.push(detector.detect(game));
    }
    matrix.push(row);
    hasSearchEntry.push(!!detector.searchEntry);

    const section = detector.searchEntry?.agentsMdSection;
    hasDocsSection.push(section ? agentsMdSections.has(section) : false);
  }

  return { games, detectors, matrix, hasSearchEntry, hasDocsSection };
}

/** Abbreviate a game slug for the terminal table header */
function abbreviate(slug: string): string {
  const abbrevs: Record<string, string> = {
    "bakers-box": "bb",
    "candy-crush": "cc",
    connections: "con",
    crazy8s: "c8s",
    jigsaw: "jg",
    "lighthouse-keeper": "lhk",
    mastermind: "mm",
    "memory-match": "mem",
    othello: "oth",
    "spelling-bee": "spb",
    "survey-says": "svs",
    "tactics-arena": "tca",
    "whack-a-mole": "wam",
    wordle: "wrd",
    ycah: "yah",
  };
  return abbrevs[slug] ?? slug.slice(0, 3);
}

const CATEGORIES: Array<{ name: string; label: string }> = [
  { name: "components", label: "COMPONENTS" },
  { name: "interactions", label: "INTERACTIONS" },
  { name: "input", label: "INPUT" },
  { name: "services", label: "SERVICES" },
  { name: "structure", label: "GAME STRUCTURE" },
];

export function formatTerminal(result: MatrixResult): string {
  const { games, detectors, matrix, hasSearchEntry, hasDocsSection } = result;
  const lines: string[] = [];

  const labelWidth = Math.max(...detectors.map((d) => d.label.length));
  const colWidth = 4;
  const abbrevs = games.map((g) => abbreviate(g.slug));

  const gameHeaders = abbrevs.map((a) => a.padStart(colWidth)).join("");
  const header = `${"".padEnd(labelWidth)}  Srch Docs${gameHeaders}`;
  lines.push(header);
  lines.push("─".repeat(header.length));

  for (const cat of CATEGORIES) {
    lines.push("");
    lines.push(`  ${cat.label}`);

    for (let i = 0; i < detectors.length; i++) {
      if (detectors[i].category !== cat.name) continue;

      const row = matrix[i];
      const gameCoverage = row.filter(Boolean).length;
      const label = detectors[i].label.padEnd(labelWidth);
      const searchMark = hasSearchEntry[i] ? "  ✓  " : "  ·  ";
      const docsMark = hasDocsSection[i] ? "  ✓  " : "  ·  ";
      const cells = row.map((v) => (v ? " ✓" : " ·").padStart(colWidth)).join("");

      const warnings: string[] = [];
      if (gameCoverage === 0) warnings.push("no games");
      if (!hasSearchEntry[i]) warnings.push("no search");
      if (!hasDocsSection[i]) warnings.push("no docs");
      const warningStr = warnings.length > 0 ? ` ← ${warnings.join(", ")}` : "";

      lines.push(`  ${label}${searchMark}${docsMark}${cells}${warningStr}`);
    }
  }

  lines.push("");
  lines.push("─".repeat(header.length));

  const totalDetectors = detectors.length;
  const searchCount = hasSearchEntry.filter(Boolean).length;
  const docsCount = hasDocsSection.filter(Boolean).length;
  const gamesCovered = detectors.filter((_, i) => matrix[i].some(Boolean)).length;

  lines.push("");
  lines.push("LAYER COVERAGE:");
  lines.push(`  Search entries:  ${searchCount}/${totalDetectors}`);
  lines.push(`  Docs sections:   ${docsCount}/${totalDetectors}`);
  lines.push(`  Game examples:   ${gamesCovered}/${totalDetectors}`);

  const noGames = detectors.filter((_, i) => !matrix[i].some(Boolean));
  const noGamesWithOtherCoverage = noGames.filter((_, idx) => {
    const i = detectors.indexOf(noGames[idx]);
    return hasSearchEntry[i] || hasDocsSection[i];
  });
  if (noGamesWithOtherCoverage.length > 0) {
    lines.push("");
    lines.push("⚡ NO GAME EXAMPLE (but has search/docs):");
    for (const d of noGamesWithOtherCoverage) {
      lines.push(`  - ${d.label}`);
    }
  }

  const singleCoverage = detectors.filter((_, i) => matrix[i].filter(Boolean).length === 1);
  if (singleCoverage.length > 0) {
    lines.push("");
    lines.push("📌 SINGLE GAME COVERAGE:");
    for (const d of singleCoverage) {
      const i = detectors.indexOf(d);
      const gameIdx = matrix[i].findIndex(Boolean);
      lines.push(`  - ${d.label} → ${games[gameIdx].slug}`);
    }
  }

  lines.push("");
  lines.push("GAME PATTERN COUNT:");
  for (let j = 0; j < games.length; j++) {
    const count = matrix.reduce((sum, row) => sum + (row[j] ? 1 : 0), 0);
    lines.push(`  ${games[j].slug.padEnd(30)} ${count}/${totalDetectors}`);
  }

  return lines.join("\n");
}

export function formatMarkdown(result: MatrixResult): string {
  const { games, detectors, matrix, hasSearchEntry, hasDocsSection } = result;
  const lines: string[] = [];

  lines.push("# Example Game Coverage Matrix");
  lines.push("");
  lines.push(
    `Generated: ${new Date().toISOString().split("T")[0]} | ${games.length} games | ${detectors.length} patterns`,
  );

  for (const cat of CATEGORIES) {
    lines.push("");
    lines.push(`## ${cat.label}`);
    lines.push("");

    const header =
      "| Pattern | Search | Docs | " +
      games.map((g) => abbreviate(g.slug)).join(" | ") +
      " | Games |";
    const sep = `| --- | --- | --- | ${games.map(() => "---").join(" | ")} | --- |`;

    lines.push(header);
    lines.push(sep);

    for (let i = 0; i < detectors.length; i++) {
      if (detectors[i].category !== cat.name) continue;

      const row = matrix[i];
      const gameCoverage = row.filter(Boolean).length;
      const cells = row.map((v) => (v ? "✓" : "·")).join(" | ");
      const searchMark = hasSearchEntry[i] ? "✓" : "·";
      const docsMark = hasDocsSection[i] ? "✓" : "·";
      const coverageLabel =
        gameCoverage === 0
          ? "**NONE**"
          : gameCoverage === 1
            ? `${gameCoverage} ⚡`
            : `${gameCoverage}`;

      lines.push(
        `| ${detectors[i].label} | ${searchMark} | ${docsMark} | ${cells} | ${coverageLabel} |`,
      );
    }
  }

  const noGames = detectors.filter((_, i) => !matrix[i].some(Boolean));
  if (noGames.length > 0) {
    lines.push("");
    lines.push("## Gaps");
    lines.push("");
    lines.push("Patterns with **zero** game examples:");
    lines.push("");
    for (const d of noGames) {
      const i = detectors.indexOf(d);
      const layers = [
        hasSearchEntry[i] ? "search ✓" : "search ·",
        hasDocsSection[i] ? "docs ✓" : "docs ·",
      ].join(", ");
      lines.push(`- **${d.label}** (${d.category}) — ${layers}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function formatCsv(result: MatrixResult): string {
  const { games, detectors, matrix, hasDocsSection } = result;
  const lines: string[] = [];

  // Header row
  const headers = [
    "Category",
    "Pattern",
    "What It Does",
    "Documented in AGENTS.md?",
    "# Example Games",
    "Which Games",
    "SDK APIs Used",
  ];
  lines.push(headers.map(csvEscape).join(","));

  // Data rows
  for (let i = 0; i < detectors.length; i++) {
    const d = detectors[i];
    const row = matrix[i];
    const matchingGames = games.filter((_, j) => row[j]).map((g) => g.slug);
    const gameCount = matchingGames.length;

    const cols = [
      d.category,
      d.label,
      d.searchEntry?.description ?? "",
      hasDocsSection[i] ? "Yes" : "NO — no docs for this",
      gameCount === 0 ? "0 — GAP" : String(gameCount),
      matchingGames.join(", ") || "None",
      d.searchEntry?.apis.join(", ") ?? "",
    ];

    lines.push(cols.map(csvEscape).join(","));
  }

  return lines.join("\n");
}

function csvEscape(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
