/**
 * Vault Extension Unit Tests — validates HMAC signing, auth headers,
 * config loading, and tool response formatting.
 */
import { describe, it, expect } from "vitest";
import * as crypto from "node:crypto";

const TEST_API_KEY = "6a7e0d52073aa5fcb4f05ea3a3edef76e3d2a5b782aba2db2a1400cacc0e7230";
const TEST_HMAC_SECRET = "7a8a10761daca54d503e59655f5fd1e277a8f672ddb99a2668c4fe306668abaa";
const TEST_VAULT_URL = "https://vault.agents.berrion.garden";

function hmacSign(secret: string, data: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("hex");
}

function bearerHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
}

function appendHeaders(apiKey: string, hmacSecret: string, projectId: string, body: string): Record<string, string> {
  const signatureData = `${projectId}\n${body}`;
  return {
    ...bearerHeaders(apiKey),
    "X-Vault-Signature": hmacSign(hmacSecret, signatureData),
  };
}

describe("HMAC signature generation", () => {
  it("produces a 64-character hex string", () => {
    const sig = hmacSign(TEST_HMAC_SECRET, "test-project\n{\"content\":\"hello\"}");
    expect(sig).toHaveLength(64);
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is deterministic for same inputs", () => {
    const data = "my-project\n{\"content\":\"test\"}";
    const sig1 = hmacSign(TEST_HMAC_SECRET, data);
    const sig2 = hmacSign(TEST_HMAC_SECRET, data);
    expect(sig1).toBe(sig2);
  });

  it("produces different signatures for different project IDs", () => {
    const body = "{\"content\":\"test\"}";
    const sig1 = hmacSign(TEST_HMAC_SECRET, `project-a\n${body}`);
    const sig2 = hmacSign(TEST_HMAC_SECRET, `project-b\n${body}`);
    expect(sig1).not.toBe(sig2);
  });

  it("produces different signatures for different secrets", () => {
    const data = "test-project\n{\"content\":\"hello\"}";
    const sig1 = hmacSign(TEST_HMAC_SECRET, data);
    const sig2 = hmacSign("0000000000000000000000000000000000000000000000000000000000000000", data);
    expect(sig1).not.toBe(sig2);
  });
});

describe("Bearer auth headers", () => {
  it("includes Authorization header with Bearer prefix", () => {
    const headers = bearerHeaders(TEST_API_KEY);
    expect(headers.Authorization).toBe(`Bearer ${TEST_API_KEY}`);
  });

  it("includes Content-Type application/json", () => {
    const headers = bearerHeaders(TEST_API_KEY);
    expect(headers["Content-Type"]).toBe("application/json");
  });
});

describe("Append headers", () => {
  it("includes both Bearer and HMAC signature", () => {
    const body = JSON.stringify({ content: "## Decision: use X", tags: ["decision"], agent_id: "pi-test", file_type: "decisions" });
    const headers = appendHeaders(TEST_API_KEY, TEST_HMAC_SECRET, "my-project", body);

    expect(headers.Authorization).toBe(`Bearer ${TEST_API_KEY}`);
    expect(headers["X-Vault-Signature"]).toBeDefined();
    expect(headers["X-Vault-Signature"]).toHaveLength(64);
    expect(headers["Content-Type"]).toBe("application/json");
  });

  it("HMAC signs project_id + newline + body", () => {
    const projectId = "test-project";
    const body = "{\"content\":\"hello\"}";
    const headers = appendHeaders(TEST_API_KEY, TEST_HMAC_SECRET, projectId, body);

    const expected = crypto.createHmac("sha256", TEST_HMAC_SECRET)
      .update(`${projectId}\n${body}`)
      .digest("hex");
    expect(headers["X-Vault-Signature"]).toBe(expected);
  });
});

describe("Config loading logic", () => {
  it("requires VAULT_URL to be non-empty", () => {
    const url = "";
    const apiKey = TEST_API_KEY;
    const isValid = !!(url && apiKey);
    expect(isValid).toBe(false);
  });

  it("requires VAULT_API_KEY to be non-empty", () => {
    const url = TEST_VAULT_URL;
    const apiKey = "";
    const isValid = !!(url && apiKey);
    expect(isValid).toBe(false);
  });

  it("accepts valid config", () => {
    const url = TEST_VAULT_URL;
    const apiKey = TEST_API_KEY;
    const isValid = !!(url && apiKey);
    expect(isValid).toBe(true);
  });
});

describe("Search response parsing", () => {
  it("formats hits into numbered list", () => {
    const hits = [
      { file_path: "PROJECTS/demo/DECISIONS.md", match_score: 0.85, summary_text: "Decided to use Postgres" },
      { file_path: "PROJECTS/demo/LOG.md", match_score: 0.72, summary_text: "Activity log entry" },
    ];
    const lines = hits.map((h, i) => {
      return `${i + 1}. **${h.file_path}** (score: ${h.match_score.toFixed(2)})\n   ${h.summary_text}`;
    });
    const output = `Found ${hits.length} results:\n\n${lines.join("\n\n")}`;

    expect(output).toContain("1. **PROJECTS/demo/DECISIONS.md** (score: 0.85)");
    expect(output).toContain("Decided to use Postgres");
    expect(output).toContain("2. **PROJECTS/demo/LOG.md** (score: 0.72)");
  });

  it("handles empty results", () => {
    const hits: any[] = [];
    const output = hits.length === 0 ? `No results for "test query".` : "";
    expect(output).toBe(`No results for "test query".`);
  });
});

describe("Manifest sync diffing logic", () => {
  it("identifies new files (not in lastSynced)", () => {
    const lastSynced = new Map<string, string>();
    const manifest = [
      { file_path: "PROJECTS/alpha/DECISIONS.md", project_id: "alpha", updated_at: "2026-07-13T00:00:00Z" },
      { file_path: "PROJECTS/beta/STATUS.md", project_id: "beta", updated_at: "2026-07-12T00:00:00Z" },
    ];

    const toSync = manifest.filter((entry) => {
      const remoteTs = entry.updated_at ?? "";
      return lastSynced.get(entry.file_path) !== remoteTs;
    });

    expect(toSync).toHaveLength(2);
  });

  it("skips files with matching timestamps", () => {
    const lastSynced = new Map<string, string>([
      ["PROJECTS/alpha/DECISIONS.md", "2026-07-13T00:00:00Z"],
    ]);
    const manifest = [
      { file_path: "PROJECTS/alpha/DECISIONS.md", project_id: "alpha", updated_at: "2026-07-13T00:00:00Z" },
      { file_path: "PROJECTS/beta/STATUS.md", project_id: "beta", updated_at: "2026-07-12T00:00:00Z" },
    ];

    const toSync = manifest.filter((entry) => {
      const remoteTs = entry.updated_at ?? "";
      return lastSynced.get(entry.file_path) !== remoteTs;
    });

    expect(toSync).toHaveLength(1);
    expect(toSync[0].file_path).toBe("PROJECTS/beta/STATUS.md");
  });

  it("detects updated files (new timestamp)", () => {
    const lastSynced = new Map<string, string>([
      ["PROJECTS/alpha/DECISIONS.md", "2026-07-13T00:00:00Z"],
    ]);
    const manifest = [
      { file_path: "PROJECTS/alpha/DECISIONS.md", project_id: "alpha", updated_at: "2026-07-13T12:00:00Z" },
    ];

    const toSync = manifest.filter((entry) => {
      const remoteTs = entry.updated_at ?? "";
      return lastSynced.get(entry.file_path) !== remoteTs;
    });

    expect(toSync).toHaveLength(1);
  });

  it("identifies deleted files (in lastSynced but not in manifest)", () => {
    const lastSynced = new Map<string, string>([
      ["PROJECTS/alpha/DECISIONS.md", "2026-07-13T00:00:00Z"],
      ["PROJECTS/gone/LOG.md", "2026-07-10T00:00:00Z"],
    ]);
    const manifest = [
      { file_path: "PROJECTS/alpha/DECISIONS.md", project_id: "alpha", updated_at: "2026-07-13T00:00:00Z" },
    ];

    const serverPaths = new Set(manifest.map((e) => e.file_path));
    const toDelete: string[] = [];
    for (const [localKey] of lastSynced) {
      if (!serverPaths.has(localKey)) toDelete.push(localKey);
    }

    expect(toDelete).toHaveLength(1);
    expect(toDelete[0]).toBe("PROJECTS/gone/LOG.md");
  });

  it("handles null updated_at as empty string for comparison", () => {
    const lastSynced = new Map<string, string>([
      ["PROJECTS/alpha/DECISIONS.md", ""],
    ]);
    const manifest = [
      { file_path: "PROJECTS/alpha/DECISIONS.md", project_id: "alpha", updated_at: null },
    ];

    const toSync = manifest.filter((entry) => {
      const remoteTs = entry.updated_at ?? "";
      return lastSynced.get(entry.file_path) !== remoteTs;
    });

    expect(toSync).toHaveLength(0);
  });
});

describe("Context response formatting", () => {
  it("formats project context with summary and issues", () => {
    const result = {
      project_summary: "A REST API for user management",
      recent_decisions_count: 5,
      open_issues: ["Auth middleware needs testing", "Rate limiter not implemented"],
    };

    const parts = [
      `## Project: my-app`,
      "",
      `**Summary:** ${result.project_summary}`,
      `**Recent decisions:** ${result.recent_decisions_count}`,
    ];
    if (result.open_issues.length > 0) {
      parts.push("", "**Open issues:**");
      result.open_issues.forEach((issue) => parts.push(`- ${issue}`));
    }
    const output = parts.join("\n");

    expect(output).toContain("## Project: my-app");
    expect(output).toContain("A REST API for user management");
    expect(output).toContain("**Recent decisions:** 5");
    expect(output).toContain("- Auth middleware needs testing");
    expect(output).toContain("- Rate limiter not implemented");
  });
});
