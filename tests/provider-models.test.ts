/**
 * Provider Model Verification — validates models.json schema,
 * uniqueness, coverage, and detects orphan models.
 */
import { describe, it, expect } from "vitest";
import { loadModels, getAgentModelIds, MODELS_PATH } from "./helpers";
import * as fs from "node:fs";

const INFRA_MODELS = new Set(["summarizer"]);

describe("models.json — valid JSON", () => {
  it("parses without error", () => {
    expect(() => JSON.parse(fs.readFileSync(MODELS_PATH, "utf-8"))).not.toThrow();
  });
});

describe("models.json — provider schema", () => {
  const data = loadModels();
  const provider = data.providers["berrion-garden"];

  it("has berrion-garden provider", () => {
    expect(provider).toBeDefined();
  });

  it("provider has correct baseUrl", () => {
    expect(provider.baseUrl).toBe("https://llms.berrion.garden/v1");
  });

  it("provider uses openai-completions API", () => {
    expect(provider.api).toBe("openai-completions");
  });

  it("has apiKey configured", () => {
    expect(provider.apiKey).toBeDefined();
    expect(provider.apiKey!.length).toBeGreaterThan(0);
  });

  it("compat flags are set", () => {
    expect(provider.compat).toBeDefined();
    expect(provider.compat!.supportsDeveloperRole).toBe(false);
    expect(provider.compat!.supportsReasoningEffort).toBe(false);
  });
});

describe("models.json — model entries", () => {
  const data = loadModels();
  const provider = data.providers["berrion-garden"];

  it("every model has an id", () => {
    for (const m of provider.models) {
      expect(m.id, "model missing id").toBeDefined();
      expect(m.id.length).toBeGreaterThan(0);
    }
  });

  it("model ids are unique", () => {
    const ids = provider.models.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every model has contextWindow defined", () => {
    for (const m of provider.models) {
      expect(m.contextWindow, `model '${m.id}' missing contextWindow`).toBeDefined();
      expect(m.contextWindow).toBeGreaterThan(0);
    }
  });

  it("reasoning models are explicitly flagged", () => {
    const reasoning = provider.models.filter((m) => m.reasoning);
    expect(reasoning.length).toBeGreaterThan(0);
    for (const m of reasoning) {
      expect(m.reasoning).toBe(true);
    }
  });

  it("multimodal model accepts image input", () => {
    const mm = provider.models.find((m) => m.id === "multimodal");
    expect(mm).toBeDefined();
    expect(mm!.input).toContain("image");
  });

  it("summarizer has large context window (>= 200K)", () => {
    const summarizer = provider.models.find((m) => m.id === "summarizer");
    expect(summarizer).toBeDefined();
    expect(summarizer!.contextWindow).toBeGreaterThanOrEqual(200000);
  });
});

describe("models.json — agent coverage", () => {
  const data = loadModels();
  const provider = data.providers["berrion-garden"];
  const modelIds = new Set(provider.models.map((m) => m.id));
  const agentModelIds = getAgentModelIds();

  it("every agent references a model that exists", () => {
    for (const id of agentModelIds) {
      expect(modelIds.has(id), `agent references unknown model '${id}'`).toBe(true);
    }
  });

  it("expected archetype models exist", () => {
    const expected = ["coder", "code_reviewer", "tool_caller", "architect", "designer", "multimodal", "orchestrator", "math_reasoner", "summarizer"];
    for (const id of expected) {
      expect(modelIds.has(id), `expected model '${id}' not found`).toBe(true);
    }
  });

  it("no orphan models (every model used by agents or infra)", () => {
    for (const m of provider.models) {
      const usedByAgent = agentModelIds.has(m.id);
      const usedByInfra = INFRA_MODELS.has(m.id);
      expect(usedByAgent || usedByInfra, `model '${m.id}' is orphaned — not used by any agent or infra`).toBe(true);
    }
  });
});
