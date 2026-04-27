import { createGameFactories } from "../../sdk";
import type { Requirement, RequirementType, SevenRulesAction, SevenRulesState } from "./state";

const { helper } = createGameFactories<SevenRulesState, SevenRulesAction>();

/** Number of rules shown and required to win a round */
export const RULE_COUNT = 7;

const VOWELS = new Set(["A", "E", "I", "O", "U"]);
const COMMON_LETTERS = new Set("ETAOINSHRDL".split(""));

function hasDoubleLetter(word: string): boolean {
  for (let i = 0; i < word.length - 1; i++) {
    if (word[i] === word[i + 1]) return true;
  }
  return false;
}

export function checkRequirement(word: string, req: Requirement): boolean {
  const upper = word.toUpperCase();

  switch (req.type) {
    case "startsWith":
      return upper.startsWith(String(req.param).toUpperCase());
    case "endsWith":
      return upper.endsWith(String(req.param).toUpperCase());
    case "contains":
      return upper.includes(String(req.param).toUpperCase());
    case "notContains":
      return !upper.includes(String(req.param).toUpperCase());
    case "length":
      return upper.length === Number(req.param);
    case "minLength":
      return upper.length >= Number(req.param);
    case "maxLength":
      return upper.length <= Number(req.param);
    case "hasDouble":
      return hasDoubleLetter(upper);
    case "vowelCount": {
      const count = [...upper].filter((c) => VOWELS.has(c)).length;
      return count === Number(req.param);
    }
    case "consonantCount": {
      const count = [...upper].filter((c) => /[A-Z]/.test(c) && !VOWELS.has(c)).length;
      return count === Number(req.param);
    }
    case "containsSubstring":
      return upper.includes(String(req.param).toUpperCase());
    case "nthLetter": {
      const pos = (req.position ?? 1) - 1;
      return upper[pos] === String(req.param).toUpperCase();
    }
    default:
      return false;
  }
}

export function checkAllRequirements(word: string, requirements: Requirement[]): boolean[] {
  return requirements.map((req) => checkRequirement(word, req));
}

export function allRequirementsSatisfied(results: boolean[]): boolean {
  return results.every((r) => r);
}

function buildCandidates(word: string): Requirement[] {
  const upper = word.toUpperCase();
  const candidates: Requirement[] = [];
  const letters = new Set(upper.split(""));

  candidates.push({
    type: "startsWith",
    icon: "arrowRight",
    description: `Starts with "${upper[0]}"`,
    param: upper[0],
  });

  candidates.push({
    type: "endsWith",
    icon: "arrowLeft",
    description: `Ends with "${upper[upper.length - 1]}"`,
    param: upper[upper.length - 1],
  });

  for (const letter of letters) {
    candidates.push({
      type: "contains",
      icon: "search",
      description: `Contains "${letter}"`,
      param: letter,
    });
  }

  const absentCommon = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    .split("")
    .filter((l) => !letters.has(l) && COMMON_LETTERS.has(l));
  for (const letter of absentCommon) {
    candidates.push({
      type: "notContains",
      icon: "x",
      description: `No letter "${letter}"`,
      param: letter,
    });
  }

  candidates.push({
    type: "length",
    icon: "hashtag",
    description: `Exactly ${upper.length} letters`,
    param: upper.length,
  });

  if (upper.length >= 5) {
    candidates.push({
      type: "minLength",
      icon: "plus",
      description: `At least ${upper.length - 1} letters`,
      param: upper.length - 1,
    });
  }

  candidates.push({
    type: "maxLength",
    icon: "minus",
    description: `At most ${upper.length + 1} letters`,
    param: upper.length + 1,
  });

  if (hasDoubleLetter(upper)) {
    candidates.push({
      type: "hasDouble",
      icon: "copy",
      description: "Has double letters",
      param: "",
    });
  }

  const vowelCount = [...upper].filter((c) => VOWELS.has(c)).length;
  candidates.push({
    type: "vowelCount",
    icon: "circle",
    description: `${vowelCount} vowels`,
    param: vowelCount,
  });

  const consonantCount = [...upper].filter((c) => /[A-Z]/.test(c) && !VOWELS.has(c)).length;
  candidates.push({
    type: "consonantCount",
    icon: "square",
    description: `${consonantCount} consonants`,
    param: consonantCount,
  });

  for (let i = 1; i < upper.length && i < 5; i++) {
    candidates.push({
      type: "nthLetter",
      icon: "target",
      description: `Letter ${i + 1} is "${upper[i]}"`,
      param: upper[i],
      position: i + 1,
    });
  }

  for (let i = 0; i < upper.length - 1; i++) {
    const sub = upper.slice(i, i + 2);
    candidates.push({
      type: "containsSubstring",
      icon: "search",
      description: `Contains "${sub}"`,
      param: sub,
    });
  }

  return candidates;
}

const CONFLICT_GROUPS: RequirementType[][] = [
  ["length", "minLength", "maxLength"],
  ["vowelCount", "consonantCount"],
];

function overlapsExisting(candidate: Requirement, selected: Requirement[]): boolean {
  const p = String(candidate.param).toUpperCase();
  for (const req of selected) {
    const rp = String(req.param).toUpperCase();
    if (
      (candidate.type === "contains" && req.type === "containsSubstring" && rp.includes(p)) ||
      (candidate.type === "containsSubstring" && req.type === "contains" && p.includes(rp))
    ) {
      return true;
    }
  }
  return false;
}

export interface GeneratedPuzzle {
  requirements: Requirement[];
  targetWord: string;
}

const MAX_WORD_ATTEMPTS = 10;

export const generateRequirements = helper(async (services, _state): Promise<GeneratedPuzzle> => {
  for (let attempt = 0; attempt < MAX_WORD_ATTEMPTS; attempt++) {
    const targetWord = await services.words.getRandomWord({
      minLength: 4,
      maxLength: 7,
      frequency: "common",
    });

    const candidates = buildCandidates(targetWord);
    const shuffled = await services.random.shuffle(candidates);

    const requirements: Requirement[] = [];
    const usedTypes = new Set<RequirementType>();

    for (const candidate of shuffled) {
      if (requirements.length >= RULE_COUNT) break;
      if (usedTypes.has(candidate.type)) continue;

      const conflicts = CONFLICT_GROUPS.find((group) => group.includes(candidate.type));
      if (conflicts?.some((t) => usedTypes.has(t))) continue;
      if (overlapsExisting(candidate, requirements)) continue;

      requirements.push(candidate);
      usedTypes.add(candidate.type);
    }

    if (requirements.length >= RULE_COUNT) {
      return { requirements, targetWord: targetWord.toUpperCase() };
    }
  }

  throw new Error("Failed to generate a puzzle with enough requirements");
});

export function computeScore(startMs: number, endMs: number, guessCount: number): number {
  const elapsedSeconds = Math.floor((endMs - startMs) / 1000);
  const timeBonus = Math.max(0, 600 - elapsedSeconds);
  const guessPenalty = Math.max(0, (guessCount - 1) * 10);
  return Math.max(100, timeBonus * 10 - guessPenalty);
}
