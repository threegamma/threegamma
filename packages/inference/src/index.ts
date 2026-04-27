import { initLogger } from "braintrust";

// Braintrust project configuration
const BRAINTRUST_PROJECT_ID = "e96a7f4a-7a81-4f81-9211-461c0cbf899e";

initLogger({
  projectId: BRAINTRUST_PROJECT_ID,
  apiKey: process.env.BRAINTRUST_API_KEY,
});

// Re-export Braintrust Eval with proper configuration
export { Eval } from "braintrust";
export * from "./anthropic-streaming";
export * from "./completions";
export * from "./cost";
export * from "./embeddings";
export * from "./gemini";
export * from "./image-generation";
export * from "./json-parsing";
export * from "./models";
export * from "./rate-limit-cache";
export * from "./retry";
export * from "./thinking";
export * from "./types";
export * from "./utils";
