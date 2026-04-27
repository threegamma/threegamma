import { createCompletion, MODELS } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import { PLATFORM_CONSTRAINTS } from "@fifth-door/loom";
import {
  GENERATE_REFINEMENT_QUESTIONS_OUTPUT_SCHEMA,
  type RefinementQuestion,
} from "@fifth-door/schemas";

const TOOL_NAME = "provide_refinement_questions";

const refinementQuestionsTool = {
  name: TOOL_NAME,
  description:
    "Submit 2-3 multiple-choice refinement questions tailored to the user's game idea. Each question needs a short key, the prompt, and 3-4 options (value + label).",
  parameters: {
    type: "object",
    properties: {
      questions: {
        type: "array",
        description: "2-3 questions specific to this game idea",
        minItems: 2,
        maxItems: 3,
        items: {
          type: "object",
          properties: {
            key: {
              type: "string",
              description: "Short identifier, e.g. topic, difficulty",
            },
            question: { type: "string", description: "The question shown to the user" },
            options: {
              type: "array",
              minItems: 3,
              maxItems: 4,
              items: {
                type: "object",
                properties: {
                  value: { type: "string", description: "Machine-friendly value" },
                  label: { type: "string", description: "Short label, 2-5 words" },
                },
                required: ["value", "label"],
              },
            },
          },
          required: ["key", "question", "options"],
        },
      },
    },
    required: ["questions"],
  },
};

const FALLBACK_QUESTIONS: RefinementQuestion[] = [
  {
    key: "vibe",
    question: "What vibe are you going for?",
    options: [
      { value: "casual", label: "Casual & Fun" },
      { value: "competitive", label: "Competitive" },
      { value: "strategic", label: "Strategic" },
      { value: "silly", label: "Silly & Chaotic" },
    ],
  },
  {
    key: "players",
    question: "How many players?",
    options: [
      { value: "solo", label: "Solo" },
      { value: "small", label: "2-4 Players" },
      { value: "party", label: "Party (5+)" },
    ],
  },
  {
    key: "length",
    question: "How long should a session be?",
    options: [
      { value: "quick", label: "Quick (1-3 min)" },
      { value: "medium", label: "Medium (3-5 min)" },
      { value: "long", label: "Long (5+ min)" },
    ],
  },
];

export async function generateRefinementQuestions(
  idea: string,
): Promise<{ questions: RefinementQuestion[] }> {
  const systemPrompt = `You are a game design assistant helping users refine their game ideas. Given a game concept, generate 2-3 specific questions that will help clarify the design.

PLATFORM:
${PLATFORM_CONSTRAINTS}

RULES:
- Questions should be about player-facing design choices: theme, difficulty, pacing, style, scoring, win conditions
- NEVER ask about implementation details, data sources, APIs, or technical architecture
- All options must be achievable within the platform constraints above
- Questions should be specific to THIS game idea, not generic
- Each question should have 3-4 concrete options
- Only ask about player count if it's not obvious (e.g., don't ask for "solitaire" or "two-player duel")
- Only ask about session length if it's not obvious from the game type (e.g., don't ask for "quick party game" or "daily puzzle")
- Focus on mechanics, theme, difficulty, or other design choices that matter for this specific game
- Keep option labels short (2-5 words)

Call ${TOOL_NAME} with your questions. Example shape for "trivia game":
- topic: "What topics should the questions cover?" — Pop Culture, Science & Nature, Mixed Grab Bag, Custom Theme
- difficulty: "How should difficulty progress?" — Gets Harder, Random Mix, Player Chooses
- players: "How many players?" — Solo, 2-4 Players, Party (5+)

Example shape for "solitaire card game":
- layout: card layout style (Klondike, Spider, FreeCell, Pyramid)
- difficulty: how forgiving (Always / Usually / Challenging)
- scoring: time, moves, or combo multipliers`;

  const userPrompt = `Generate 2-3 refinement questions for this game idea: "${idea}"`;

  const result = await createCompletion({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    model: MODELS.GROQ_GPT_OSS_120B,
    temperature: 0.7,
    tools: [refinementQuestionsTool],
    tool_choice: { type: "tool", name: TOOL_NAME },
  });

  const toolCalls = result.message.tool_calls;
  if (!toolCalls?.length) {
    logger.error("Refinement questions: no tool call in LLM response");
    return { questions: FALLBACK_QUESTIONS };
  }

  const toolCall = toolCalls[0];

  let parsedArgs: unknown;
  try {
    parsedArgs = JSON.parse(toolCall.function.arguments);
  } catch (error) {
    logger.error("Failed to parse refinement questions tool arguments", { error });
    return { questions: FALLBACK_QUESTIONS };
  }

  const validated = GENERATE_REFINEMENT_QUESTIONS_OUTPUT_SCHEMA.safeParse(parsedArgs);
  if (!validated.success) {
    logger.error("Refinement questions schema validation failed", {
      issues: validated.error.issues,
    });
    return { questions: FALLBACK_QUESTIONS };
  }

  const { questions } = validated.data;

  if (questions.length === 0) {
    logger.error("Refinement questions: LLM returned empty questions array");
    return { questions: FALLBACK_QUESTIONS };
  }

  logger.info("Refinement questions from tool", {
    ideaLength: idea.length,
    questionCount: questions.length,
  });

  return { questions: questions.slice(0, 3) };
}
