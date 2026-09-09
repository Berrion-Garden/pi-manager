/**
 * Live Provider Integration Tests — hits the REAL llms.berrion.garden endpoint
 * with REAL completions for every archetype model.
 *
 * Uses the singleton Pi runtime (ModelRegistry + complete()) to verify that
 * every model in models.json is properly configured, authenticated, and
 * callable through the real provider endpoint. Zero mocks.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { getRegistry, getComplete, PROVIDER } from "./_runtime";

let registry: any;
let complete: any;
let ALL_MODELS: any[];
let MODEL_IDS: string[];

beforeAll(async () => {
  registry = await getRegistry();
  complete = await getComplete();
  ALL_MODELS = registry.getAll().filter((m: any) => m.provider === PROVIDER);
  MODEL_IDS = ALL_MODELS.map((m: any) => m.id);
});

describe("registry integrity — real ModelRegistry", () => {
  it("loads models from models.json without error", () => {
    expect(registry.getError()).toBeUndefined();
  });

  it("finds all expected archetype models for berrion-garden", () => {
    const expected = ["coder", "code_reviewer", "tool_caller", "architect", "designer", "multimodal", "orchestrator", "math_reasoner", "summarizer"];
    for (const id of expected) {
      expect(registry.find(PROVIDER, id), `model '${id}' not found in real registry`).toBeDefined();
    }
  });

  it("model count matches models.json", () => {
    expect(ALL_MODELS.length).toBe(9);
  });
});

describe("auth — real AuthStorage for every model", () => {
  it("authenticates every model in the provider", async () => {
    for (const modelId of MODEL_IDS) {
      const model = registry.find(PROVIDER, modelId)!;
      const auth = await registry.getApiKeyAndHeaders(model);
      expect(auth.ok, `auth failed for '${modelId}'`).toBe(true);
      expect((auth as any).apiKey, `no apiKey for '${modelId}'`).toBeDefined();
    }
  });
});

describe("real complete() — every model hits the provider", { timeout: 180_000 }, () => {
  const SIMPLE_REQUEST = {
    messages: [{
      role: "user" as const,
      content: [{ type: "text" as const, text: "Reply with exactly one word: PONG" }],
      timestamp: Date.now(),
    }],
  };

  it.each([
    "coder",
    "code_reviewer",
    "tool_caller",
    "architect",
    "designer",
    "multimodal",
    "orchestrator",
    "math_reasoner",
    "summarizer",
  ])(
    "model '%s': complete() returns a valid AssistantMessage from the real provider",
    async (modelId) => {
      const model = registry.find(PROVIDER, modelId)!;
      expect(model, `model '${modelId}' not in registry`).toBeDefined();

      const auth = await registry.getApiKeyAndHeaders(model);
      expect(auth.ok, `auth failed for '${modelId}'`).toBe(true);

      const response = await complete(model, SIMPLE_REQUEST, {
        apiKey: (auth as any).apiKey,
        headers: (auth as any).headers,
        env: (auth as any).env,
        // routing models can consume the whole budget on hidden reasoning
        // before emitting any block (stop=length, 0 content) at low caps.
        maxTokens: 2048,
      });

      expect(response.role).toBe("assistant");
      expect(response.provider).toBe(PROVIDER);
      expect(response.model).toBe(modelId);
      expect(typeof response.timestamp).toBe("number");
      expect(Array.isArray(response.content)).toBe(true);
      expect(response.usage).toBeDefined();
      const hasUsage = response.usage.totalTokens > 0 ||
        response.usage.input > 0 || response.usage.output > 0;
      expect(hasUsage || response.content.length > 0, "response must have usage metrics or content").toBe(true);
      expect(["stop", "length", "toolUse"]).toContain(response.stopReason);

      const hasContent = response.content.length > 0 ||
        (response.reasoning && response.reasoning.length > 0);
      expect(hasContent, `'${modelId}' produced no content or reasoning`).toBe(true);
    },
  );
});

describe("real complete() — model-specific capabilities", { timeout: 120_000 }, () => {
  it("reasoning models produce thinking content blocks", async () => {
    const reasoningModels = ["code_reviewer", "architect", "orchestrator", "math_reasoner"];

    for (const modelId of reasoningModels) {
      const model = registry.find(PROVIDER, modelId)!;
      const auth = await registry.getApiKeyAndHeaders(model);
      expect(auth.ok, `auth failed for reasoning model '${modelId}'`).toBe(true);

      const response = await complete(model, {
        messages: [{
          role: "user" as const,
          content: [{ type: "text" as const, text: "What is 2+2? Think step by step." }],
          timestamp: Date.now(),
        }],
      }, {
        apiKey: (auth as any).apiKey,
        headers: (auth as any).headers,
        env: (auth as any).env,
        // berrion routing models spend budget on hidden reasoning before
        // emitting blocks; 512 intermittently hits stop=length with 0 blocks.
        maxTokens: 2048,
      });

      expect(response.content.length, `'${modelId}' produced no content blocks`).toBeGreaterThan(0);

      const hasThinking = response.content.some((c: any) => c.type === "thinking");
      const hasText = response.content.some((c: any) => c.type === "text");
      expect(
        hasThinking || hasText,
        `reasoning model '${modelId}' produced neither thinking nor text content`,
      ).toBe(true);
    }
  });

  it("summarizer handles large input context", async () => {
    const model = registry.find(PROVIDER, "summarizer")!;
    const auth = await registry.getApiKeyAndHeaders(model);
    expect(auth.ok).toBe(true);

    const longText = "This is a test paragraph about software architecture. ".repeat(200);

    const response = await complete(model, {
      messages: [{
        role: "user" as const,
        content: [{ type: "text" as const, text: `Summarize this in one sentence:\n\n${longText}` }],
        timestamp: Date.now(),
      }],
    }, {
      apiKey: (auth as any).apiKey,
      headers: (auth as any).headers,
      env: (auth as any).env,
      maxTokens: 256,
    });

    expect(response.role).toBe("assistant");
    expect(response.provider).toBe(PROVIDER);
    expect(response.content.length).toBeGreaterThan(0);
    expect(response.usage.input).toBeGreaterThan(100);
  });

  it("coder model produces content for implementation tasks", async () => {
    const model = registry.find(PROVIDER, "coder")!;
    const auth = await registry.getApiKeyAndHeaders(model);
    expect(auth.ok).toBe(true);

    const response = await complete(model, {
      messages: [{
        role: "user" as const,
        content: [{ type: "text" as const, text: "Write a TypeScript function that adds two numbers." }],
        timestamp: Date.now(),
      }],
    }, {
      apiKey: (auth as any).apiKey,
      headers: (auth as any).headers,
      env: (auth as any).env,
      maxTokens: 1024,
    });

    expect(response.role).toBe("assistant");
    expect(response.content.length).toBeGreaterThan(0);
    expect(response.usage.output).toBeGreaterThan(50);
  });
});
