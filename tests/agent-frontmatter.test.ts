/**
 * Agent Frontmatter Validation — ensures every agent .md file has correct
 * model, thinking, and max_turns fields that align with models.json.
 */
import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { parseFrontmatter, loadModels, getAgentFiles, AGENT_DIR } from "./helpers";

const models = (() => {
  const data = loadModels();
  const provider = data.providers["berrion-garden"];
  const map = new Map<string, { id: string; reasoning?: boolean }>();
  for (const m of provider.models) map.set(m.id, m);
  return map;
})();

const agentFiles = getAgentFiles();

describe("agent frontmatter — structural validity", () => {
  it("finds at least one agent file", () => {
    expect(agentFiles.length).toBeGreaterThan(0);
  });

  it.each(agentFiles.map((f) => [path.basename(f, ".md"), f]))(
    "%s: has valid frontmatter delimiters",
    (_name, filePath) => {
      const content = fs.readFileSync(filePath as string, "utf-8");
      expect(content.startsWith("---\n"), "must start with --- delimiter").toBe(true);
      expect(content.indexOf("\n---", 4), "must have closing --- delimiter").toBeGreaterThan(0);
    },
  );
});

describe("agent frontmatter — model alignment", () => {
  it.each(agentFiles.map((f) => [path.basename(f, ".md"), f]))(
    "%s: has model field in provider/id format that resolves",
    (_name, filePath) => {
      const content = fs.readFileSync(filePath as string, "utf-8");
      const fm = parseFrontmatter(content);

      expect(fm.model, "missing model field").toBeDefined();
      expect(fm.model).toContain("/");

      const [provider, modelId] = (fm.model as string).split("/");
      expect(provider).toBe("berrion-garden");
      expect(models.has(modelId), `model '${modelId}' not in models.json`).toBe(true);
    },
  );

  it.each(agentFiles.map((f) => [path.basename(f, ".md"), f]))(
    "%s: thinking field matches model reasoning flag",
    (_name, filePath) => {
      const content = fs.readFileSync(filePath as string, "utf-8");
      const fm = parseFrontmatter(content);
      const [, modelId] = (fm.model ?? "").split("/");
      const model = models.get(modelId);
      expect(model, `model '${modelId}' must exist for thinking check`).toBeDefined();

      if (model!.reasoning) {
        expect(fm.thinking, `reasoning model '${modelId}' should have thinking: high`).toBe("high");
      } else {
        expect(fm.thinking, `non-reasoning model '${modelId}' should omit thinking`).toBeUndefined();
      }
    },
  );
});

describe("agent frontmatter — operational fields", () => {
  it.each(agentFiles.map((f) => [path.basename(f, ".md"), f]))(
    "%s: has valid max_turns (1-50)",
    (_name, filePath) => {
      const content = fs.readFileSync(filePath as string, "utf-8");
      const fm = parseFrontmatter(content);
      expect(fm.max_turns, "missing max_turns").toBeDefined();
      const turns = parseInt(fm.max_turns as string, 10);
      expect(Number.isNaN(turns), "max_turns is not a number").toBe(false);
      expect(turns).toBeGreaterThan(0);
      expect(turns).toBeLessThanOrEqual(50);
    },
  );

  it.each(agentFiles.map((f) => [path.basename(f, ".md"), f]))(
    "%s: has description and tools",
    (_name, filePath) => {
      const content = fs.readFileSync(filePath as string, "utf-8");
      const fm = parseFrontmatter(content);
      expect(fm.description, "missing description").toBeDefined();
      expect(fm.description!.length).toBeGreaterThan(10);
      expect(fm.tools, "missing tools").toBeDefined();
      expect(fm.tools!.split(",").length).toBeGreaterThan(0);
    },
  );

  it.each(agentFiles.map((f) => [path.basename(f, ".md"), f]))(
    "%s: does not have deprecated 'name' field",
    (_name, filePath) => {
      const content = fs.readFileSync(filePath as string, "utf-8");
      const fm = parseFrontmatter(content);
      expect(fm.name, "'name' field is deprecated — filename is canonical").toBeUndefined();
    },
  );

  it.each(agentFiles.map((f) => [path.basename(f, ".md"), f]))(
    "%s: has extensions set (no full inheritance — prevents manager clobbering)",
    (_name, filePath) => {
      const content = fs.readFileSync(filePath as string, "utf-8");
      const fm = parseFrontmatter(content);
      expect(fm.extensions, "subagents must explicitly set extensions").toBeDefined();
      expect(fm.extensions).not.toBe("true");
      const val = fm.extensions!;
      const isValid = val === "false" || val.includes("lifecycle");
      expect(isValid, `extensions must be 'false' or explicitly list allowed extensions, got: ${val}`).toBe(true);
    },
  );

  it.each(agentFiles.map((f) => [path.basename(f, ".md"), f]))(
    "%s: has skills: false (prevents skill inheritance and knowledge leakage)",
    (_name, filePath) => {
      const content = fs.readFileSync(filePath as string, "utf-8");
      const fm = parseFrontmatter(content);
      expect(fm.skills, "subagents must set skills: false to prevent knowledge leakage").toBe("false");
    },
  );
});
