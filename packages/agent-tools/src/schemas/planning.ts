import type { Tool } from "@fifth-door/inference";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Shared sub-schemas
// ---------------------------------------------------------------------------

const implementationTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  files: z.array(z.string()),
  description: z.string(),
});

const assetDeclarationSchema = z.object({
  slug: z.string(),
  description: z.string(),
});

const coverArtSchema = z.object({
  gameTitle: z.string().describe("The title of the game"),
  gameDescription: z
    .string()
    .describe("A brief description of what the game is about and its core mechanics"),
  visualElements: z
    .string()
    .optional()
    .describe("Specific visual elements to include (e.g., 'poker cards, medical syringes, dice')"),
  chromeColor: z
    .string()
    .optional()
    .describe("Hex color for the game's chrome bar background (e.g., '#1a5c2e')"),
});

// ---------------------------------------------------------------------------
// Zod schemas (for AI SDK tool registry)
// ---------------------------------------------------------------------------

export const loadSkillsSchema = z
  .object({
    slugs: z
      .array(z.string())
      .describe(
        "Skill slugs to load. Batch all relevant slugs into one call — include the primary archetype AND any related primitives you expect to need.",
      ),
  })
  .describe(
    "Load the full contents of one or more PM skills from the master index. Use when a skill's triggers match the current request and you need its design guidance before planning. Batch all relevant slugs — including related skills you can anticipate needing — into a single call. Does not end your turn — follow with respond, submitPlan, or submitEdit.",
  );

export const submitPlanSchema = z
  .object({
    spec: z.string().describe("Behavioral product specification (markdown)"),
    designDecisions: z
      .array(
        z.object({
          category: z.enum([
            "data-strategy",
            "difficulty",
            "scoring",
            "content-architecture",
            "ux",
            "other",
          ]),
          decision: z.string(),
        }),
      )
      .describe("Architectural and game-design decisions bridging spec to implementation"),
    tasks: z
      .array(implementationTaskSchema)
      .describe("Ordered implementation tasks for the engineer"),
    assets: z
      .object({
        images: z.array(assetDeclarationSchema),
        soundSets: z.array(z.string()),
      })
      .describe("Asset declarations: images to generate and sound sets to include"),
    coverArt: coverArtSchema
      .optional()
      .describe(
        "Cover art parameters. Include for every new game — generates visual branding for the game's listing.",
      ),
  })
  .describe(
    "Submit a complete game plan for a new game. Use when the user wants a new game built from scratch.",
  );

export const submitEditSchema = z
  .object({
    spec: z
      .string()
      .optional()
      .describe(
        "Updated behavioral spec (full rewrite). Only include if the user's request changes game behavior. Omit for bug fixes or polish.",
      ),
    tasks: z
      .array(implementationTaskSchema)
      .optional()
      .describe("Targeted implementation tasks for the engineer"),
    assets: z
      .object({
        add: z.array(assetDeclarationSchema).optional().describe("New images to generate and add"),
        remove: z.array(z.string()).optional().describe("Slugs of images to remove"),
        update: z
          .array(assetDeclarationSchema)
          .optional()
          .describe("Existing images to regenerate with a new description"),
      })
      .optional()
      .describe(
        "Patch to apply to the game's assets. Include only the changes — omit when assets are unchanged.",
      ),
    coverArt: coverArtSchema
      .optional()
      .describe(
        "Cover art parameters. Include when the user asks to regenerate cover art or the game's identity has changed significantly.",
      ),
  })
  .describe(
    "Submit targeted edit tasks for an existing game. Use for feature changes, bug fixes, visual polish, or asset regeneration. Include an updated spec only if the game's behavior is changing.",
  );

export const respondSchema = z
  .object({
    message: z.string().describe("Plain text message to show the user"),
    questions: z
      .array(
        z.object({
          question: z.string(),
          options: z
            .array(
              z.object({
                text: z.string(),
                recommended: z.boolean().optional(),
              }),
            )
            .optional(),
        }),
      )
      .optional()
      .describe("Optional structured questions with multiple-choice options"),
  })
  .describe(
    "Respond to the user with a message. Use for conversation, clarification, or when you need more information before dispatching work. Can optionally include structured questions.",
  );

// ---------------------------------------------------------------------------
// Inferred types
// ---------------------------------------------------------------------------

export type LoadSkillsInput = z.infer<typeof loadSkillsSchema>;
export type SubmitPlanInput = z.infer<typeof submitPlanSchema>;
export type SubmitEditInput = z.infer<typeof submitEditSchema>;
export type RespondInput = z.infer<typeof respondSchema>;

// ---------------------------------------------------------------------------
// Inference tool definitions (for createCompletion in PM)
// ---------------------------------------------------------------------------

export const LOAD_SKILLS_TOOL: Tool = {
  name: "loadSkills",
  description: loadSkillsSchema.description!,
  parameters: {
    type: "object",
    required: ["slugs"],
    properties: {
      slugs: {
        type: "array",
        description:
          "Skill slugs to load. Batch all relevant slugs into one call — include the primary archetype AND any related primitives you expect to need.",
        items: { type: "string" },
      },
    },
  },
};

export const SUBMIT_PLAN_TOOL: Tool = {
  name: "submitPlan",
  description: submitPlanSchema.description!,
  parameters: {
    type: "object",
    required: ["spec", "designDecisions", "tasks", "assets"],
    properties: {
      spec: {
        type: "string",
        description: "Behavioral product specification (markdown)",
      },
      designDecisions: {
        type: "array",
        description: "Architectural and game-design decisions bridging spec to implementation",
        items: {
          type: "object",
          required: ["category", "decision"],
          properties: {
            category: {
              type: "string",
              enum: [
                "data-strategy",
                "difficulty",
                "scoring",
                "content-architecture",
                "ux",
                "other",
              ],
            },
            decision: { type: "string" },
          },
        },
      },
      tasks: {
        type: "array",
        description: "Ordered implementation tasks for the engineer",
        items: {
          type: "object",
          required: ["id", "title", "files", "description"],
          properties: {
            id: { type: "string" },
            title: { type: "string" },
            files: { type: "array", items: { type: "string" } },
            description: { type: "string" },
          },
        },
      },
      assets: {
        type: "object",
        description: "Asset declarations: images to generate and sound sets to include",
        required: ["images", "soundSets"],
        properties: {
          images: {
            type: "array",
            items: {
              type: "object",
              required: ["slug", "description"],
              properties: {
                slug: { type: "string" },
                description: { type: "string" },
              },
            },
          },
          soundSets: {
            type: "array",
            items: { type: "string" },
          },
        },
      },
      coverArt: {
        type: "object",
        description:
          "Cover art parameters. Include for every new game — generates visual branding for the game's listing.",
        required: ["gameTitle", "gameDescription"],
        properties: {
          gameTitle: { type: "string", description: "The title of the game" },
          gameDescription: {
            type: "string",
            description: "A brief description of what the game is about and its core mechanics",
          },
          visualElements: {
            type: "string",
            description:
              "Specific visual elements to include (e.g., 'poker cards, medical syringes, dice')",
          },
          chromeColor: {
            type: "string",
            description: "Hex color for the game's chrome bar background (e.g., '#1a5c2e')",
          },
        },
      },
    },
  },
};

export const SUBMIT_EDIT_TOOL: Tool = {
  name: "submitEdit",
  description: submitEditSchema.description!,
  parameters: {
    type: "object",
    properties: {
      spec: {
        type: "string",
        description:
          "Updated behavioral spec (full rewrite). Only include if the user's request changes game behavior. Omit for bug fixes or polish.",
      },
      tasks: {
        type: "array",
        description: "Targeted implementation tasks for the engineer",
        items: {
          type: "object",
          required: ["id", "title", "files", "description"],
          properties: {
            id: { type: "string" },
            title: { type: "string" },
            files: { type: "array", items: { type: "string" } },
            description: { type: "string" },
          },
        },
      },
      assets: {
        type: "object",
        description:
          "Patch to apply to the game's assets. Include only the changes — omit when assets are unchanged.",
        properties: {
          add: {
            type: "array",
            description: "New images to generate and add",
            items: {
              type: "object",
              required: ["slug", "description"],
              properties: {
                slug: { type: "string" },
                description: { type: "string" },
              },
            },
          },
          remove: {
            type: "array",
            description: "Slugs of images to remove",
            items: { type: "string" },
          },
          update: {
            type: "array",
            description: "Existing images to regenerate with a new description",
            items: {
              type: "object",
              required: ["slug", "description"],
              properties: {
                slug: { type: "string" },
                description: { type: "string" },
              },
            },
          },
        },
      },
      coverArt: {
        type: "object",
        description:
          "Cover art parameters. Include when the user asks to regenerate cover art or the game's identity has changed significantly.",
        required: ["gameTitle", "gameDescription"],
        properties: {
          gameTitle: { type: "string", description: "The title of the game" },
          gameDescription: {
            type: "string",
            description: "A brief description of what the game is about and its core mechanics",
          },
          visualElements: {
            type: "string",
            description:
              "Specific visual elements to include (e.g., 'poker cards, medical syringes, dice')",
          },
          chromeColor: {
            type: "string",
            description: "Hex color for the game's chrome bar background (e.g., '#1a5c2e')",
          },
        },
      },
    },
  },
};

export const RESPOND_TOOL: Tool = {
  name: "respond",
  description: respondSchema.description!,
  parameters: {
    type: "object",
    required: ["message"],
    properties: {
      message: {
        type: "string",
        description: "Plain text message to show the user",
      },
      questions: {
        type: "array",
        description: "Optional structured questions with multiple-choice options",
        items: {
          type: "object",
          required: ["question"],
          properties: {
            question: { type: "string" },
            options: {
              type: "array",
              items: {
                type: "object",
                required: ["text"],
                properties: {
                  text: { type: "string" },
                  recommended: { type: "boolean" },
                },
              },
            },
          },
        },
      },
    },
  },
};
