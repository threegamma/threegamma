import { beforeEach, describe, expect, it, vi } from "vitest";

// Set up environment variables BEFORE any imports
vi.hoisted(() => {
  process.env.ANTHROPIC_API_KEY = "test-anthropic-key";
  process.env.OPENROUTER_API_KEY = "test-openrouter-key";
  process.env.GROQ_API_KEY = "test-groq-key";
  process.env.OPENAI_API_KEY = "test-openai-key";
});

// Mock the completion modules
vi.mock("./anthropic");
vi.mock("./groq");
vi.mock("./openai");

import * as anthropicModule from "./anthropic";
import * as groqModule from "./groq";
import { createCompletion } from "./index";
import { MODELS } from "./models";
import * as openaiModule from "./openai";
import { rateLimitCache } from "./retry";

describe("createCompletion with Provider Failover", () => {
  beforeEach(async () => {
    // Clear rate limit cache before each test to ensure test isolation
    await rateLimitCache.clear();
    // Clear all mocks before each test
    vi.clearAllMocks();
  });
  it("should use the original provider when successful", async () => {
    const mockResponse = {
      message: { role: "assistant" as const, content: "test response" },
    };

    vi.spyOn(anthropicModule, "anthropicCompletion").mockResolvedValue(mockResponse);

    const result = await createCompletion({
      messages: [{ role: "user", content: "test" }],
      model: MODELS.CLAUDE_4_5_SONNET,
    });

    expect(result.message.content).toBe("test response");
    expect(result.providerMetadata?.usedModel).toBe(MODELS.CLAUDE_4_5_SONNET);
    expect(result.providerMetadata?.hadFailover).toBe(false);
  });

  it("should failover to different provider on rate limit", async () => {
    const mockResponse = {
      message: { role: "assistant" as const, content: "fallback response" },
    };

    // Anthropic fails with rate limit
    vi.spyOn(anthropicModule, "anthropicCompletion").mockRejectedValue({
      status: 429,
    });

    // OpenRouter succeeds
    vi.spyOn(openaiModule, "openaiCompletion").mockResolvedValue(mockResponse);

    const result = await createCompletion({
      messages: [{ role: "user", content: "test" }],
      model: MODELS.CLAUDE_4_5_SONNET,
      retry: { maxRetries: 2, baseDelay: 10 },
    });

    expect(result.message.content).toBe("fallback response");
    expect(result.providerMetadata?.requestedModel).toBe(MODELS.CLAUDE_4_5_SONNET);
    expect(result.providerMetadata?.hadFailover).toBe(true);
    expect(result.providerMetadata?.usedModel).not.toBe(MODELS.CLAUDE_4_5_SONNET);
  });

  it("should use custom fallback models", async () => {
    const mockResponse = {
      message: { role: "assistant" as const, content: "groq response" },
    };

    // Anthropic fails
    vi.spyOn(anthropicModule, "anthropicCompletion").mockRejectedValue({
      status: 503,
    });

    // Groq succeeds
    vi.spyOn(groqModule, "groqCompletion").mockResolvedValue(mockResponse);

    const result = await createCompletion({
      messages: [{ role: "user", content: "test" }],
      model: MODELS.CLAUDE_4_5_SONNET,
      retry: {
        maxRetries: 2,
        baseDelay: 10,
        fallbackModels: [MODELS.GROQ_LLAMA_3_3_70B],
      },
    });

    expect(result.message.content).toBe("groq response");
    expect(result.providerMetadata?.hadFailover).toBe(true);
    expect(result.providerMetadata?.usedModel).toBe(MODELS.GROQ_LLAMA_3_3_70B);
  });

  it("should track provider switches via callback", async () => {
    const mockResponse = {
      message: { role: "assistant" as const, content: "fallback response" },
    };

    vi.spyOn(anthropicModule, "anthropicCompletion").mockRejectedValue({
      status: 429,
    });

    vi.spyOn(openaiModule, "openaiCompletion").mockResolvedValue(mockResponse);

    const onProviderSwitch = vi.fn();

    await createCompletion({
      messages: [{ role: "user", content: "test" }],
      model: MODELS.CLAUDE_4_5_SONNET,
      retry: {
        maxRetries: 2,
        baseDelay: 10,
        onProviderSwitch,
      },
    });

    expect(onProviderSwitch).toHaveBeenCalledWith(
      MODELS.CLAUDE_4_5_SONNET,
      expect.any(String),
      expect.stringContaining("failed"),
    );
  });

  it("should route to correct provider based on model", async () => {
    const mockResponse = {
      message: { role: "assistant" as const, content: "response" },
    };

    // Test Anthropic routing
    vi.spyOn(anthropicModule, "anthropicCompletion").mockResolvedValue(mockResponse);
    await createCompletion({
      messages: [{ role: "user", content: "test" }],
      model: MODELS.CLAUDE_4_5_SONNET,
    });
    expect(anthropicModule.anthropicCompletion).toHaveBeenCalled();

    // Test Groq routing
    vi.spyOn(groqModule, "groqCompletion").mockResolvedValue(mockResponse);
    await createCompletion({
      messages: [{ role: "user", content: "test" }],
      model: MODELS.GROQ_LLAMA_3_3_70B,
    });
    expect(groqModule.groqCompletion).toHaveBeenCalled();

    // Test OpenRouter routing
    vi.spyOn(openaiModule, "openaiCompletion").mockResolvedValue(mockResponse);
    await createCompletion({
      messages: [{ role: "user", content: "test" }],
      model: MODELS.GPT_5_2,
    });
    expect(openaiModule.openaiCompletion).toHaveBeenCalled();
  });

  it("should handle multiple fallback attempts", async () => {
    const mockResponse = {
      message: { role: "assistant" as const, content: "final response" },
    };

    // Anthropic fails
    vi.spyOn(anthropicModule, "anthropicCompletion").mockRejectedValue({
      status: 429,
    });

    // First fallback (OpenRouter) fails
    vi.spyOn(openaiModule, "openaiCompletion")
      .mockRejectedValueOnce({ status: 503 })
      .mockResolvedValueOnce(mockResponse);

    const result = await createCompletion({
      messages: [{ role: "user", content: "test" }],
      model: MODELS.CLAUDE_4_5_SONNET,
      retry: { maxRetries: 2, baseDelay: 10 },
    });

    expect(result.providerMetadata?.hadFailover).toBe(true);
    expect(result.providerMetadata?.attemptedProviders.length).toBeGreaterThan(1);
  });

  it("should include all provider metadata in response", async () => {
    vi.spyOn(anthropicModule, "anthropicCompletion").mockRejectedValue({
      status: 429,
    });

    vi.spyOn(openaiModule, "openaiCompletion").mockResolvedValue({
      message: { role: "assistant" as const, content: "metadata test response" },
    });

    const result = await createCompletion({
      messages: [{ role: "user", content: "test" }],
      model: MODELS.CLAUDE_4_5_SONNET,
      retry: { maxRetries: 2, baseDelay: 10 },
    });

    // Should have provider metadata
    expect(result.providerMetadata).toBeDefined();
    expect(result.providerMetadata?.requestedModel).toBe(MODELS.CLAUDE_4_5_SONNET);
    expect(result.providerMetadata?.usedModel).toBeDefined();
    expect(result.providerMetadata?.hadFailover).toBe(true);
    expect(result.providerMetadata?.attemptedProviders).toBeDefined();
    expect(result.providerMetadata!.attemptedProviders.length).toBeGreaterThan(0);

    // Should have message
    expect(result.message).toBeDefined();
    expect(result.message.role).toBe("assistant");
  });
});
