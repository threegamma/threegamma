import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { wrapAnthropic, wrapOpenAI } from "braintrust";
import OpenAI from "openai";

const DEFAULT_OPTIONS = {
  timeout: 300_000, // 5 minutes default for all requests,
  maxRetries: 0, // Disable silent SDK retries - we handle retries in our retry.ts logic
};

// Create clients with extended timeouts for long-running LLM responses
export const anthropic = wrapAnthropic(
  new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    ...DEFAULT_OPTIONS,
  }),
);

export const openrouter = wrapOpenAI(
  new OpenAI({
    apiKey: process.env.OPENROUTER_API_KEY || "dummy-key-for-development",
    baseURL: "https://openrouter.ai/api/v1",
    ...DEFAULT_OPTIONS,
  }),
);

export const groq = wrapOpenAI(
  new OpenAI({
    apiKey: process.env.GROQ_API_KEY || "dummy-key-for-development",
    baseURL: "https://api.groq.com/openai/v1",
    ...DEFAULT_OPTIONS,
  }),
);

export const openai = wrapOpenAI(
  new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || "dummy-key-for-development",
    ...DEFAULT_OPTIONS,
  }),
);

// Google Gemini client
// Uses Vertex AI service account credentials from GOOGLE_VERTEX_AI_WEB_CREDENTIALS
// Created lazily to ensure env vars are loaded
let _geminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (_geminiClient) return _geminiClient;

  const credentialsJson = process.env.GOOGLE_VERTEX_AI_WEB_CREDENTIALS;

  // Try Vertex AI service account first
  if (credentialsJson) {
    try {
      const credentials = JSON.parse(credentialsJson);
      _geminiClient = new GoogleGenAI({
        vertexai: true,
        project: credentials.project_id,
        location: "global",
        googleAuthOptions: {
          credentials,
        },
      });
      return _geminiClient;
    } catch (e) {
      console.error("Failed to parse GOOGLE_VERTEX_AI_WEB_CREDENTIALS:", e);
    }
  }

  // Fall back to OpenAI if no Gemini credentials
  throw new Error(
    "Gemini credentials not configured. Set GOOGLE_VERTEX_AI_WEB_CREDENTIALS. " +
      "Make sure your API server is started with direnv loaded (run: direnv allow && bun run dev)",
  );
}

export { getGeminiClient as gemini };
