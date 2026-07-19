/**
 * Shared test utilities — single source of truth for frontmatter parsing
 * and common file loading used across multiple test suites.
 */
import * as fs from "node:fs";
import * as path from "node:path";

export const REPO_ROOT = path.join(__dirname, "..");
export const AGENT_DIR = path.join(REPO_ROOT, "agents");
export const MODELS_PATH = path.join(REPO_ROOT, "models.json");
export const SETTINGS_PATH = path.join(REPO_ROOT, "settings.json");
export const SUBAGENTS_PATH = path.join(REPO_ROOT, "subagents.json");
export const NPM_MODULES = path.join(REPO_ROOT, "npm", "node_modules");

export interface ModelEntry {
  id: string;
  reasoning?: boolean;
  contextWindow?: number;
  input?: string[];
}

export interface ProviderConfig {
  baseUrl: string;
  api: string;
  apiKey?: string;
  compat?: Record<string, boolean>;
  models: ModelEntry[];
}

export interface ModelsJson {
  providers: Record<string, ProviderConfig>;
}

export interface SettingsJson {
  extensions?: string[];
  defaultProvider?: string;
  defaultModel?: string;
  [key: string]: unknown;
}

export function parseFrontmatter(content: string): Record<string, string> {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const result: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const m = line.match(/^(\w[\w-]*)\s*:\s*(.+)$/);
    if (m) result[m[1]] = m[2].trim();
  }
  return result;
}

export function loadModels(): ModelsJson {
  return JSON.parse(fs.readFileSync(MODELS_PATH, "utf-8"));
}

export function loadSettings(): SettingsJson {
  return JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf-8"));
}

export function getAgentFiles(): string[] {
  return fs.readdirSync(AGENT_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => path.join(AGENT_DIR, f));
}

export function getAgentModelIds(): Set<string> {
  const ids = new Set<string>();
  for (const file of getAgentFiles()) {
    const content = fs.readFileSync(file, "utf-8");
    const fm = parseFrontmatter(content);
    if (fm.model) {
      const [, modelId] = fm.model.split("/");
      if (modelId) ids.add(modelId);
    }
  }
  return ids;
}
