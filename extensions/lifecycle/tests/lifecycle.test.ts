/**
 * Lifecycle Extension Integration Tests — uses the REAL ModelRegistry,
 * REAL AuthStorage, and REAL generateBranchSummary() against the live
 * llms.berrion.garden summarizer endpoint.
 *
 * Zero mocks. Zero stubs. Real provider calls.
 *
 * Note: Compaction is now owned by pi-lcm. This extension only handles
 * branch summaries via session_before_tree.
 */
import { describe, it, expect, beforeAll } from "vitest";
import * as path from "node:path";
import * as os from "node:os";

const PI_DIST = path.join(os.homedir(), ".local/lib/node_modules/@earendil-works/pi-coding-agent/dist/index.js");
const PI_AI_COMPAT = path.join(os.homedir(), ".local/lib/node_modules/@earendil-works/pi-coding-agent/node_modules/@earendil-works/pi-ai/dist/compat.js");
const MODELS_JSON = path.join(os.homedir(), ".pi/agent/models.json");

const PROVIDER = "berrion-garden";
const SUMMARIZER = "summarizer";

let pi: any;
let registry: any;
let generateBranchSummary: any;

beforeAll(async () => {
  pi = await import(PI_DIST);
  const compat = await import(PI_AI_COMPAT);
  generateBranchSummary = pi.generateBranchSummary;

  const authStorage = pi.AuthStorage.create();
  registry = pi.ModelRegistry.create(authStorage, MODELS_JSON);
});

describe("lifecycle — summarizer model resolution", { timeout: 30_000 }, () => {
  it("resolves summarizer model from real registry", () => {
    const model = registry.find(PROVIDER, SUMMARIZER);
    expect(model).toBeDefined();
    expect(model.id).toBe(SUMMARIZER);
    expect(model.provider).toBe(PROVIDER);
  });

  it("authenticates summarizer with real AuthStorage", async () => {
    const model = registry.find(PROVIDER, SUMMARIZER);
    const auth = await registry.getApiKeyAndHeaders(model);
    expect(auth.ok).toBe(true);
    expect((auth as any).apiKey).toBeDefined();
    expect((auth as any).apiKey.length).toBeGreaterThan(0);
  });

  it("summarizer has appropriate context window for summaries (>= 200K)", () => {
    const model = registry.find(PROVIDER, SUMMARIZER);
    expect(model.contextWindow).toBeGreaterThanOrEqual(200000);
  });
});

describe("lifecycle — real generateBranchSummary() against live provider", { timeout: 120_000 }, () => {
  it("generateBranchSummary() summarizes entries via the real summarizer endpoint", async () => {
    const model = registry.find(PROVIDER, SUMMARIZER);
    const auth = await registry.getApiKeyAndHeaders(model);
    expect(auth.ok).toBe(true);

    const entries = [
      {
        uuid: "e-001",
        parentUuid: null,
        type: "message",
        message: {
          role: "user",
          content: [{ type: "text", text: "Refactor the database module to use connection pooling" }],
          timestamp: Date.now() - 120000,
        },
      },
      {
        uuid: "e-002",
        parentUuid: "e-001",
        type: "message",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "I'll refactor the database module. First, let me install pg-pool and update the connection configuration to use a pool instead of individual connections. I've modified db.ts to export a Pool instance and updated all query functions to use pool.query()." }],
          timestamp: Date.now() - 100000,
        },
      },
      {
        uuid: "e-003",
        parentUuid: "e-002",
        type: "message",
        message: {
          role: "user",
          content: [{ type: "text", text: "Great, now add retry logic for transient failures" }],
          timestamp: Date.now() - 80000,
        },
      },
    ];

    const result = await generateBranchSummary(entries, {
      model,
      apiKey: (auth as any).apiKey,
      headers: (auth as any).headers,
      env: (auth as any).env,
      signal: AbortSignal.timeout(60_000),
      reserveTokens: 16384,
    });

    expect(result).toBeDefined();
    expect(result.summary).toBeDefined();
    expect(typeof result.summary).toBe("string");
    expect(result.summary.length).toBeGreaterThan(10);
  });
});
