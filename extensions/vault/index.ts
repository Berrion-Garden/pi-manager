/**
 * Vault Sync Extension — transparent read/write/search for the Agent Memory Vault.
 *
 * Agents see a local directory (~/.pi/agent/vault/) that mirrors the remote vault.
 * The extension polls GET /files for the full manifest and pulls anything that changed.
 * No subscriptions, no tracking — the server is the single source of truth.
 *
 * Config: VAULT_URL, VAULT_API_KEY, VAULT_HMAC_SECRET in ~/.pi/agent/.env
 * Tools: vault_search, vault_context, vault_append
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import * as crypto from "node:crypto";

// ── Types ───────────────────────────────────────────────────────────────────

interface VaultConfig {
  url: string;
  apiKey: string;
  hmacSecret: string;
  localDir: string;
  agentId: string;
}

interface ConfigResult {
  config: VaultConfig | null;
  error?: string;
}

interface ManifestEntry {
  file_path: string;
  project_id: string;
  updated_at: string | null;
}

interface SearchHit {
  file_path: string;
  match_score: number;
  summary_text: string;
}

// ── Config ──────────────────────────────────────────────────────────────────

const AGENT_DIR = path.join(os.homedir(), ".pi", "agent");
const TIMEOUT_MS = 10_000;
const SYNC_INTERVAL_MS = 30_000;
const PROJECT_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

function loadDotEnv(): Record<string, string> {
  const envPath = path.join(AGENT_DIR, ".env");
  try {
    if (!fs.existsSync(envPath)) return {};
    const content = fs.readFileSync(envPath, "utf-8");
    const env: Record<string, string> = {};
    for (const line of content.split("\n")) {
      const trimmed = line.replace(/\r$/, "").trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      env[key] = value;
    }
    return env;
  } catch {
    return {};
  }
}

function loadConfig(): ConfigResult {
  const dotEnv = loadDotEnv();
  const url = (process.env.VAULT_URL || dotEnv.VAULT_URL || "").replace(/\/$/, "");
  const apiKey = process.env.VAULT_API_KEY || dotEnv.VAULT_API_KEY || "";
  const hmacSecret = process.env.VAULT_HMAC_SECRET || dotEnv.VAULT_HMAC_SECRET || "";

  if (!url) {
    return { config: null, error: "Missing env var: VAULT_URL. Check ~/.pi/agent/.env" };
  }

  return {
    config: {
      url,
      apiKey,
      hmacSecret: hmacSecret || "",
      localDir: path.join(AGENT_DIR, "vault"),
      agentId: `pi-${os.hostname()}`,
    },
  };
}

function validateProjectId(id: string): boolean {
  return PROJECT_ID_RE.test(id) && !id.includes("..") && id.length <= 128;
}

// ── HMAC + Auth ─────────────────────────────────────────────────────────────

function bearerHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function hmacSign(secret: string, data: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("hex");
}

function appendHeaders(config: VaultConfig, projectId: string, body: string): Record<string, string> {
  const signatureData = `${projectId}\n${body}`;
  return {
    ...bearerHeaders(config.apiKey),
    "X-Vault-Signature": hmacSign(config.hmacSecret, signatureData),
  };
}

// ── HTTP ────────────────────────────────────────────────────────────────────

async function vaultFetch(config: VaultConfig, urlPath: string, opts: RequestInit = {}): Promise<Response> {
  const url = `${config.url}${urlPath}`;
  try {
    const headers: Record<string, string> = {
      ...bearerHeaders(config.apiKey),
      ...(opts.headers && typeof opts.headers === "object" && !Array.isArray(opts.headers)
        ? (opts.headers as Record<string, string>)
        : {}),
    };
    return await fetch(url, { ...opts, headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new Error(`Vault request timed out (${TIMEOUT_MS / 1000}s): ${urlPath}`);
    }
    throw new Error(`Vault unreachable: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// ── Sync ────────────────────────────────────────────────────────────────────

const lastSynced = new Map<string, string>();

async function fetchManifest(cfg: VaultConfig): Promise<ManifestEntry[]> {
  const res = await vaultFetch(cfg, "/files");
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data?.files) ? data.files : [];
}

async function syncAll(cfg: VaultConfig): Promise<void> {
  const manifest = await fetchManifest(cfg);

  for (const entry of manifest) {
    const key = entry.file_path;
    const remoteTs = entry.updated_at ?? "";
    if (lastSynced.get(key) === remoteTs) continue;

    try {
      const res = await vaultFetch(cfg, `/vault/${key}`);
      if (res.ok) {
        const localPath = path.join(cfg.localDir, key);
        fs.mkdirSync(path.dirname(localPath), { recursive: true });
        fs.writeFileSync(localPath, await res.text(), "utf-8");
        lastSynced.set(key, remoteTs);
      }
    } catch {
      // Non-critical: individual file failures don't block sync
    }
  }

  // Remove local files that no longer exist on server
  const serverPaths = new Set(manifest.map((e) => e.file_path));
  for (const [localKey] of lastSynced) {
    if (!serverPaths.has(localKey)) {
      const localPath = path.join(cfg.localDir, localKey);
      try {
        if (fs.existsSync(localPath)) fs.unlinkSync(localPath);
      } catch {
        // best-effort cleanup
      }
      lastSynced.delete(localKey);
    }
  }
}

// ── Tool Helpers ────────────────────────────────────────────────────────────

function ok(text: string, details: Record<string, unknown> = {}) {
  return { content: [{ type: "text" as const, text }], details };
}

function fail(text: string) {
  return { content: [{ type: "text" as const, text }], details: {}, isError: true as const };
}

// ── Module State ────────────────────────────────────────────────────────────

let config: VaultConfig | null = null;
let configError: string | undefined;
let syncTimer: ReturnType<typeof setInterval> | null = null;

function configErrorMessage(): string {
  return configError
    ? `Vault config error: ${configError}`
    : "Vault not configured. Set VAULT_URL and VAULT_API_KEY in ~/.pi/agent/.env";
}

// ── Extension Entry ─────────────────────────────────────────────────────────

export default function (pi: ExtensionAPI) {
  pi.on("session_start", () => {
    const result = loadConfig();
    config = result.config;
    configError = result.error;

    if (configError) {
      console.warn(`[vault] ${configError}`);
    }
    if (!config) return;

    // Initial full sync — deferred so it doesn't block session_start.
    // Sync errors are non-critical (cached local files still work).
    setTimeout(() => syncAll(config).catch(() => {}), 0);

    // Poll every 30s
    if (syncTimer) clearInterval(syncTimer);
    const cfg = config;
    syncTimer = setInterval(() => {
      syncAll(cfg).catch(() => {});
    }, SYNC_INTERVAL_MS);
  });

  // ── vault_search ────────────────────────────────────────────────────────

  pi.registerTool({
    name: "vault_search",
    label: "Vault Search",
    description: "Search the shared Agent Memory Vault for project decisions, status updates, and historical context. Uses hybrid BM25 + vector search.",
    promptSnippet: "Search shared project knowledge base",
    promptGuidelines: [
      "Use before starting work on a project to check for prior decisions and context.",
      "Supports natural language queries. Returns ranked results with file paths and summaries.",
      "Optional project_id narrows results to a specific project.",
    ],
    parameters: Type.Object({
      query: Type.String({ description: "Search query (natural language)" }),
      project_id: Type.Optional(Type.String({ description: "Filter by project ID" })),
      limit: Type.Optional(Type.Number({ description: "Max results (default 5)" })),
    }),
    async execute(_id: string, params: { query: string; project_id?: string; limit?: number }) {
      if (!config) return fail(configErrorMessage());

      try {
        const limit = Math.max(1, Math.min(params.limit ?? 5, 20));
        const searchParams = new URLSearchParams({ q: params.query, limit: String(limit) });
        if (params.project_id) searchParams.set("project_id", params.project_id);

        const res = await vaultFetch(config, `/search?${searchParams}`);
        if (!res.ok) {
          return fail(`Vault search failed (HTTP ${res.status}). Check VAULT_API_KEY in ~/.pi/agent/.env`);
        }

        const data = await res.json();
        const hits: SearchHit[] = Array.isArray(data?.hits) ? data.hits : [];
        const total: number = typeof data?.total === "number" ? data.total : hits.length;

        if (hits.length === 0) {
          return ok(`No results for "${params.query}".`, { query: params.query, total: 0 });
        }

        const lines = hits.map((h, i) =>
          `${i + 1}. **${h.file_path}** (score: ${(h.match_score ?? 0).toFixed(2)})\n   ${h.summary_text ?? ""}`,
        );
        return ok(`Found ${total} results:\n\n${lines.join("\n\n")}`, { query: params.query, total });
      } catch (err) {
        return fail(`Vault search error: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  });

  // ── vault_context ───────────────────────────────────────────────────────

  pi.registerTool({
    name: "vault_context",
    label: "Vault Project Context",
    description: "Load full project context from the vault — summary, recent decisions count, and open issues. Use for cold-start on a project.",
    promptSnippet: "Get project context from vault",
    promptGuidelines: [
      "Call at the start of work on a project to understand current state.",
      "Returns project summary, decision count, and open issues.",
    ],
    parameters: Type.Object({
      project_id: Type.String({ description: "Project identifier (e.g. 'my-app', 'pi-orchestrator')" }),
    }),
    async execute(_id: string, params: { project_id: string }) {
      if (!config) return fail(configErrorMessage());

      try {
        const res = await vaultFetch(config, `/context?project_id=${encodeURIComponent(params.project_id)}`);
        if (!res.ok) {
          return fail(`Vault context failed (HTTP ${res.status}) for "${params.project_id}".`);
        }

        const data = await res.json();
        const summary = data?.project_summary ?? "(no summary yet)";
        const decisions = typeof data?.recent_decisions_count === "number" ? data.recent_decisions_count : 0;
        const issues: string[] = Array.isArray(data?.open_issues) ? data.open_issues : [];

        const parts = [
          `## Project: ${params.project_id}`,
          "",
          `**Summary:** ${summary}`,
          `**Recent decisions:** ${decisions}`,
        ];
        if (issues.length > 0) {
          parts.push("", "**Open issues:**");
          issues.forEach((issue) => parts.push(`- ${issue}`));
        }
        return ok(parts.join("\n"), { project_id: params.project_id, decisions });
      } catch (err) {
        return fail(`Vault context error: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  });

  // ── vault_append ────────────────────────────────────────────────────────

  pi.registerTool({
    name: "vault_append",
    label: "Vault Append",
    description: "Append a decision, status update, or log entry to a project in the shared vault. All agents see this automatically.",
    promptSnippet: "Record a decision or status update",
    promptGuidelines: [
      "Use after completing significant work to record decisions and outcomes.",
      "file_type: 'decisions' for architectural decisions, 'status' for progress updates, 'log' for activity.",
      "Content should be markdown. Prefix with ## heading for readability.",
      "Writes are visible to all agents automatically.",
    ],
    parameters: Type.Object({
      project_id: Type.String({ description: "Project identifier" }),
      content: Type.String({ description: "Markdown content to append" }),
      file_type: Type.Optional(
        Type.Union([Type.Literal("decisions"), Type.Literal("status"), Type.Literal("log")], {
          description: "Target file: decisions (default), status, or log",
        }),
      ),
      tags: Type.Optional(Type.Array(Type.String(), { description: "Tags for indexing" })),
    }),
    async execute(_id: string, params: { project_id: string; content: string; file_type?: "decisions" | "status" | "log"; tags?: string[] }) {
      if (!config) return fail(configErrorMessage());
      if (!config.hmacSecret) {
        return fail("VAULT_HMAC_SECRET not set — writes require HMAC auth. Check ~/.pi/agent/.env");
      }
      if (!validateProjectId(params.project_id)) {
        return fail(`Invalid project_id "${params.project_id}". Must match: letters, digits, dots, hyphens, underscores.`);
      }

      try {
        const fileType = params.file_type || "decisions";
        const body = JSON.stringify({
          content: params.content,
          tags: params.tags || [],
          agent_id: config.agentId,
          file_type: fileType,
        });

        const res = await vaultFetch(config, `/projects/${encodeURIComponent(params.project_id)}/append`, {
          method: "POST",
          headers: appendHeaders(config, params.project_id, body),
          body,
        });

        if (!res.ok) {
          return fail(`Vault append failed (HTTP ${res.status}). Check VAULT_API_KEY and VAULT_HMAC_SECRET in ~/.pi/agent/.env`);
        }

        const fileMap = { decisions: "DECISIONS.md", status: "STATUS.md", log: "LOG.md" } as const;

        // Immediate sync so local files reflect the write
        await syncAll(config);

        return ok(`Appended to ${params.project_id}/${fileMap[fileType]}`, { project_id: params.project_id, file_type: fileType });
      } catch (err) {
        return fail(`Vault append error: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  });
}
