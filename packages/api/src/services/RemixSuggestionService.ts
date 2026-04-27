import type { GameRepository, GameVersionRepository } from "@fifth-door/db";
import { createCompletion, MODELS } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type { RemixSuggestion } from "@fifth-door/schemas";

export class RemixSuggestionService {
  constructor(
    private gameRepository: GameRepository,
    private gameVersionRepository: GameVersionRepository,
  ) {}

  async generateThemeSuggestions(
    gameId: number,
    previousSuggestions?: RemixSuggestion[],
  ): Promise<RemixSuggestion[]> {
    const game = await this.gameRepository.findById(gameId);
    if (!game) {
      throw new Error(`Game ${gameId} not found`);
    }

    const latestVersion = await this.gameVersionRepository.findLatestActiveByGameId(gameId);
    if (!latestVersion) {
      throw new Error(`Game ${gameId} has no active version`);
    }
    const rulebook = latestVersion.rulebook || "";

    const systemPrompt = `You are a game designer suggesting theme re-skins. Read the game rules and suggest themes where the mechanics make sense.

The suggested themes must be COMPLETELY DIFFERENT from the original game's theme. A basketball game should NOT get basketball-related suggestions. A cooking game should NOT get food suggestions. The goal is a fresh, unexpected re-skin that transforms the feel of the game.

The theme should fit the gameplay:
- If it's about clearing/moving things → themes about organizing, escaping, solving
- If it's competitive → themes with rivalry, contests, races
- If it's about timing/sequences → themes with urgency, chains, patterns

Themes should feel culturally relevant and fun — think pop culture references, nostalgic eras (80s, 90s, Y2K), internet culture, celebrity worlds, or specific subcultures. Avoid generic fantasy tropes like "medieval kingdom" or "space adventure" unless they have a fresh spin.

Return ONLY a JSON array with exactly 3 items:
[
  { "title": "Short Theme Name", "description": "Simple 5-8 word description of the setting" }
]

Keep descriptions plain and clear — just describe the setting, not poetic flourishes.`;

    const examplePool = [
      "90s basketball",
      "reality TV",
      "memes",
      "celebrity drama",
      "food trends",
      "office politics",
      "boy bands",
      "soap operas",
      "vintage Hollywood",
      "street fashion",
      "podcasters",
      "gym culture",
      "dating apps",
      "true crime",
      "karaoke night",
      "theme parks",
      "high school drama",
      "cooking competition",
      "road trips",
      "pet influencers",
      "90s sitcoms",
      "wrestling drama",
      "fashion week",
      "indie bands",
      "food critics",
      "airport chaos",
      "wedding planning",
      "home renovation",
      "book clubs",
      "wine moms",
      "tech bros",
      "art heists",
      "game shows",
      "talk shows",
      "sports drafts",
      "music festivals",
      "cruise ships",
      "summer camp",
      "college dorms",
      "neighborhood drama",
    ];
    const shuffledExamples = [...examplePool].sort(() => Math.random() - 0.5);
    const examples = shuffledExamples.slice(0, 5).join(", ");

    let userPrompt = `Game: "${game.title}"
Description: ${game.subtitle || "No description"}

Generate 3 theme ideas with variety:
- IMPORTANT: Themes must be COMPLETELY DIFFERENT from the original game. If it's a basketball game, don't suggest basketball themes. If it's cooking-themed, don't suggest food themes. The whole point is a fresh re-skin.
- Pull from pop culture, nostalgia, internet culture, or real-world scenarios
- Examples: ${examples}
- 1 can be more fantastical (sci-fi, mythology) if it fits the mechanics
- Avoid generic themes like "medieval kingdom" or "space adventure"`;

    if (previousSuggestions && previousSuggestions.length > 0) {
      userPrompt += `\n\nDO NOT suggest anything similar to: ${previousSuggestions.map((s) => s.title).join(", ")}. Go in completely different directions.`;
    }

    const result = await createCompletion({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "system", content: `## Game Rules\n\n${rulebook}` },
        { role: "user", content: userPrompt },
      ],
      model: MODELS.GROQ_GPT_OSS_120B,
      temperature: 1.0,
    });

    const response = result.message.content || "";
    logger.info(
      `Theme suggestion response (${response.length} chars): ${response.substring(0, 200)}...`,
    );

    const fallbackPool: RemixSuggestion[] = [
      { title: "90s Hip Hop Beef", description: "Rappers competing for street cred" },
      { title: "Influencer House", description: "Content creators chasing viral fame" },
      { title: "Alien Invasion B-Movie", description: "Campy 50s sci-fi with bad effects" },
      { title: "Reality TV Drama", description: "Contestants scheming for the final rose" },
      { title: "Food Truck Showdown", description: "Chefs battling for the lunch crowd" },
      { title: "80s Aerobics Competition", description: "Spandex, sweatbands, and synth music" },
      { title: "Office Politics", description: "Climbing the corporate ladder" },
      { title: "Meme Lords", description: "Internet icons battling for relevance" },
      { title: "Hollywood Golden Age", description: "Classic movie stars and studio drama" },
      { title: "Startup Pitch Night", description: "Founders desperate to impress VCs" },
    ];
    const shuffled = [...fallbackPool].sort(() => Math.random() - 0.5);
    return this.parseSuggestions(response, 3, shuffled.slice(0, 3));
  }

  async generateMechanicalSuggestions(
    gameId: number,
    selectedTheme?: string,
  ): Promise<RemixSuggestion[]> {
    const game = await this.gameRepository.findById(gameId);
    if (!game) {
      throw new Error(`Game ${gameId} not found`);
    }

    const latestVersion = await this.gameVersionRepository.findLatestActiveByGameId(gameId);
    if (!latestVersion) {
      throw new Error(`Game ${gameId} has no active version`);
    }
    const rulebook = latestVersion.rulebook || "";

    const minPlayers = game.manifest.minPlayers ?? 1;
    const maxPlayers = game.manifest.maxPlayers ?? 1;
    const isSinglePlayer = maxPlayers === 1;

    const playerContext = isSinglePlayer
      ? "This is a SINGLE-PLAYER game. Only suggest mechanics that make sense for solo play (e.g., scoring variants, difficulty modes, time pressure, undo limits). Do NOT suggest anything involving other players, opponents, or multiplayer interactions."
      : `This is a ${minPlayers}-${maxPlayers} player game. Suggest mechanics appropriate for multiplayer (e.g., stealing, blocking, trading, alliances).`;

    const systemPrompt = `You are a game mechanic designer who suggests interesting rule twists. Given a game's rules, suggest 1-2 mechanical variations that would create a fresh experience.

CRITICAL PLAYER COUNT CONSTRAINT:
${playerContext}

Your suggestions should:
- Change HOW the game plays, not just its theme/visuals
- Be simple enough to explain in one sentence
- Create meaningfully different gameplay dynamics
- Be compatible with the existing game structure
- Be appropriate for the player count

${
  isSinglePlayer
    ? `GOOD single-player twists:
- "Start with fewer moves available"
- "Add a time limit per puzzle"
- "No undo - every move is final"
- "Bonus points for solving in fewer moves"
- "Progressive difficulty - each level harder than the last"`
    : `GOOD multiplayer twists:
- "Make 2s wild cards that can match any suit"
- "Players get 3 lives instead of instant elimination"
- "Add a bonus round when someone goes out"
- "Players can steal one card per round"`
}

BAD suggestions (too vague or thematic):
- "Make it more exciting" (not specific)
- "Add a pirate theme" (that's theme, not mechanics)
- "Make it harder" (not actionable)
${isSinglePlayer ? '- "Players can block each other" (this is single-player!)' : ""}

Return ONLY a JSON array with 1-2 items:
[
  { "title": "Short Twist Name", "description": "One sentence explaining the rule change" }
]`;

    const themeContext = selectedTheme
      ? `\nNEW THEME: "${selectedTheme}" — suggest mechanics that fit this new theme, not the original game's theme.`
      : "";

    const userPrompt = `Game: "${game.title}"
Description: ${game.subtitle || "No description"}
Players: ${isSinglePlayer ? "Single-player only" : `${minPlayers}-${maxPlayers} players`}${themeContext}

Suggest 1-2 mechanical rule twists that would make this game play differently.`;

    const result = await createCompletion({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "system", content: `## Game Rules\n\n${rulebook}` },
        { role: "user", content: userPrompt },
      ],
      model: MODELS.GROQ_GPT_OSS_120B,
      temperature: 0.9,
    });

    const response = result.message.content || "";
    logger.info(
      `Mechanical suggestion response (${response.length} chars): ${response.substring(0, 200)}...`,
    );

    return this.parseSuggestions(response, 2, [
      { title: "Add a Wildcard", description: "One card type can match anything" },
      { title: "Second Chances", description: "Players get 2 lives before elimination" },
    ]);
  }

  private parseSuggestions(
    response: string,
    limit: number,
    fallback: RemixSuggestion[],
  ): RemixSuggestion[] {
    try {
      let jsonText = response.trim();
      if (jsonText.includes("```")) {
        const match = jsonText.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/);
        if (match) jsonText = match[1];
      }

      const suggestions = JSON.parse(jsonText) as RemixSuggestion[];
      if (
        !Array.isArray(suggestions) ||
        suggestions.some((s) => typeof s.title !== "string" || typeof s.description !== "string")
      ) {
        throw new Error("Invalid suggestions format");
      }

      return suggestions.slice(0, limit);
    } catch (error) {
      logger.error("Failed to parse suggestions:", error);
      return fallback;
    }
  }
}
