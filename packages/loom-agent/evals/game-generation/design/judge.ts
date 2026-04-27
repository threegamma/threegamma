import { createCompletion, MODELS } from "@fifth-door/inference";
import type { Screenshot } from "../faithfulness";
import { DIMENSIONS, type Dimension, type DimensionScore } from "./types";

const RUBRIC = `## Context

- These are screenshots of a mobile web game captured during a play session. The player has already seen onboarding/tutorial screens explaining the rules and controls — do not penalize for lack of visible instructions.
- Score design **execution quality**, not creativity or originality. A conventional design that is clean, consistent, and well-executed should score well. Don't penalize standard aesthetic choices (e.g. purple for a puzzle game, green for a board game) that are internally consistent and intentional.
- Look carefully at all visible UI elements before scoring — small indicators, badges, icons, and status elements are easy to miss.

## Rubric

1. **Information Clarity** — Can the player understand game state at a glance?

   Look for:
   - Current turn/active player is immediately identifiable
   - Scores, health, resources, or key stats are visible without searching
   - Clear hierarchy between primary info (what's happening now) and secondary info (running totals, rules, metadata)
   - Recent state changes are visually distinguishable from static state (e.g. highlighted last move, updated score)
   - No important information hidden behind menus, scrolling, or ambiguous icons

2. **Action Affordances** — Are available actions visually obvious and inviting?

   Look for:
   - Interactive elements (buttons, cards, board cells) look tappable/clickable — distinct from static content
   - Disabled/unavailable actions are visually muted, not just identical to enabled ones
   - The primary action stands out from secondary actions (size, color, position)
   - Clear indication of whose input is expected and what kind of input (tap, drag, type, select)
   - No "mystery meat" interactions where the player must guess what's clickable

3. **Layout and Space** — Is the layout well-organized for a mobile viewport?

   Look for:
   - Primary interaction area (board, cards, play field) is prominent and visible without scrolling
   - Controls and info are organized into clear zones (e.g. game area, status bar, action bar)
   - Appropriate density — not cramped with tiny tap targets, not wastefully empty
   - Touch targets are adequately sized and spaced for finger input
   - Content flows naturally for the game type (e.g. board games center the board, card games show the hand)

4. **Visual Coherence** — Is the visual design internally consistent and intentional?

   Look for:
   - Consistent color palette used deliberately — colors serve a purpose or follow a system
   - Typography is intentional: readable sizes, consistent font usage, not mixing many fonts arbitrarily
   - Spacing and alignment follow a visible system (consistent padding, aligned elements)
   - Visual assets (icons, illustrations, backgrounds) share a style rather than looking sourced from different places
   - Overall impression: do the design choices feel deliberate, even if simple?

5. **Thematic Fit** — Does the design reflect the game's theme and genre?

   Look for:
   - Visual treatment connects to the game's subject matter (a casino game should feel like a casino, a nature puzzle should feel organic, a war game should feel tactical)
   - Interaction patterns are appropriate for the genre (a card game shows hands and a discard pile, a board game shows a board, a word game emphasizes letters)
   - Information architecture matches genre expectations (a strategy game surfaces tactical data, a casual game keeps it simple)
   - Emotional tone of the design matches the gameplay (tense games feel tense, playful games feel playful)
   - The theme is expressed through design choices, not just text labels`;

function buildJudgePrompt(gameDescription: string, spec: string): string {
  return `You are evaluating the visual design quality of a mobile web game from screenshots captured during gameplay. Score the game on each of the following dimensions (0-10).

## Game Context

This game was described by the user as: "${gameDescription}"

## Game Specification

${spec}

${RUBRIC}

## Instructions

- Score each dimension independently from 0 to 10.
- A score of 5 means "adequate/functional". Below 5 means actively problematic. Above 5 means genuinely good. 8+ means excellent.
- Be calibrated: most games should land in the 4-7 range. Reserve 9-10 for exceptional work and 0-2 for broken/unusable.
- Consider all provided screenshots together — they show the game at different points during play.
- Provide brief, specific reasoning for each score referencing what you actually see in the screenshots.

Respond with a JSON object:
{
  "information_clarity": { "score": <0-10>, "reasoning": "<why>" },
  "action_affordances": { "score": <0-10>, "reasoning": "<why>" },
  "layout_and_space": { "score": <0-10>, "reasoning": "<why>" },
  "visual_coherence": { "score": <0-10>, "reasoning": "<why>" },
  "thematic_fit": { "score": <0-10>, "reasoning": "<why>" }
}`;
}

export async function judgeDesign(
  screenshots: Screenshot[],
  gameDescription: string,
  spec: string,
): Promise<Record<Dimension, DimensionScore>> {
  const prompt = buildJudgePrompt(gameDescription, spec);

  const result = await createCompletion({
    model: MODELS.CLAUDE_4_6_SONNET,
    messages: [
      {
        role: "user",
        content: prompt,
        images: screenshots.map((s) => ({
          base64: s.base64,
          mediaType: "image/png" as const,
        })),
      },
    ],
    temperature: 0,
    maxTokens: 1024,
  });

  const content = result.message.content;
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`Design judge did not return valid JSON: ${content}`);
  }

  const parsed = JSON.parse(jsonMatch[0]) as Record<Dimension, DimensionScore>;

  for (const dim of DIMENSIONS) {
    if (!parsed[dim] || typeof parsed[dim].score !== "number") {
      throw new Error(`Design judge missing dimension "${dim}" in response`);
    }
  }

  return parsed;
}
