/**
 * Settings & Config Validation — ensures settings.json and subagents.json
 * are well-formed, internally consistent, and aligned with models.json.
 *
 * Tests are DYNAMIC — they validate structure and resolvability rather than
 * hardcoding expected extension lists (which drift as extensions are added).
 */
import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { loadModels, loadSettings, SETTINGS_PATH, SUBAGENTS_PATH, NPM_MODULES, REPO_ROOT } from "./helpers";

describe("settings.json", () => {
  it("parses as valid JSON", () => {
    expect(() => loadSettings()).not.toThrow();
  });

  const settings = loadSettings();

  it("has extensions array with at least one entry", () => {
    expect(Array.isArray(settings.extensions)).toBe(true);
    expect(settings.extensions!.length).toBeGreaterThan(0);
  });

  it("has no duplicate extensions", () => {
    const unique = new Set(settings.extensions);
    expect(unique.size, "duplicate extension entries found").toBe(settings.extensions!.length);
  });

  it("local extension paths exist on disk", () => {
    for (const ext of settings.extensions!) {
      if (ext.startsWith("/")) {
        expect(fs.existsSync(ext), `extension path does not exist: ${ext}`).toBe(true);
      }
    }
  });

  it("npm extensions resolve in node_modules with pi.extensions entry", () => {
    for (const ext of settings.extensions!) {
      if (!ext.startsWith("npm:")) continue;
      const pkgName = ext.replace("npm:", "");
      const pkgDir = path.join(NPM_MODULES, pkgName);
      expect(fs.existsSync(pkgDir), `npm extension not installed: ${pkgName}`).toBe(true);

      const pkgJson = JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf-8"));
      expect(pkgJson.pi?.extensions, `${pkgName} missing pi.extensions in package.json`).toBeDefined();
    }
  });

  // packages entries carry an exact version pin (npm:name@ver); extensions
  // entries are unversioned refs. Compare on the base name.
  const baseName = (s: string) => {
    const rest = s.replace("npm:", "");
    const at = rest.lastIndexOf("@");
    return at > 0 ? rest.slice(0, at) : rest;
  };

  it("packages array is a subset of extensions (every package is also listed as extension)", () => {
    const packages = (settings as any).packages as string[] | undefined;
    if (!packages) return;
    const extBases = new Set(settings.extensions!.map(baseName));
    for (const pkg of packages) {
      expect(extBases.has(baseName(pkg)), `package ${pkg} should also be in extensions`).toBe(true);
    }
  });

  it("packages array entries are installed", () => {
    const packages = (settings as any).packages as string[] | undefined;
    if (!packages) return;
    for (const pkg of packages) {
      const pkgName = baseName(pkg);
      const pkgDir = path.join(NPM_MODULES, pkgName);
      expect(fs.existsSync(pkgDir), `package not installed: ${pkgName}`).toBe(true);
    }
  });

  it("pi-subagents is first extension (required for watchdog and lifecycle events)", () => {
    expect(settings.extensions![0]).toBe("npm:@tintinweb/pi-subagents");
  });

  it("watchdog loads after pi-subagents (depends on manager Symbol)", () => {
    const subagentsIdx = settings.extensions!.indexOf("npm:@tintinweb/pi-subagents");
    const watchdogIdx = settings.extensions!.findIndex((e) => e.includes("watchdog"));
    if (watchdogIdx >= 0) {
      expect(watchdogIdx).toBeGreaterThan(subagentsIdx);
    }
  });

  it("cc-safety-net loads before content extensions (blocks destructive commands early)", () => {
    const safetyIdx = settings.extensions!.indexOf("npm:cc-safety-net");
    const memoryIdx = settings.extensions!.indexOf("npm:pi-hermes-memory");
    if (safetyIdx >= 0 && memoryIdx >= 0) {
      expect(safetyIdx).toBeLessThan(memoryIdx);
    }
  });

  it("defaultProvider resolves in models.json", () => {
    expect(settings.defaultProvider).toBeDefined();
    const models = loadModels();
    expect(models.providers[settings.defaultProvider!], `provider '${settings.defaultProvider}' not in models.json`).toBeDefined();
  });

  it("defaultModel resolves in the default provider", () => {
    expect(settings.defaultModel).toBeDefined();
    const models = loadModels();
    const provider = models.providers[settings.defaultProvider!];
    const modelIds = provider.models.map((m) => m.id);
    expect(modelIds, `model '${settings.defaultModel}' not in provider`).toContain(settings.defaultModel);
  });
});

describe("subagents.json", () => {
  it("parses as valid JSON", () => {
    expect(() => JSON.parse(fs.readFileSync(SUBAGENTS_PATH, "utf-8"))).not.toThrow();
  });

  const config = JSON.parse(fs.readFileSync(SUBAGENTS_PATH, "utf-8"));

  it("disables default agents", () => {
    expect(config.disableDefaultAgents).toBe(true);
  });

  it("has sensible maxConcurrent", () => {
    expect(config.maxConcurrent).toBeGreaterThan(0);
    expect(config.maxConcurrent).toBeLessThanOrEqual(8);
  });

  it("has sensible defaultMaxTurns", () => {
    expect(config.defaultMaxTurns).toBeGreaterThan(0);
    expect(config.defaultMaxTurns).toBeLessThanOrEqual(100);
  });
});
