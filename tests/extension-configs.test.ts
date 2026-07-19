/**
 * Extension Config Validation — ensures new extension packages are
 * correctly installed and their configs are well-formed.
 */
import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { REPO_ROOT, NPM_MODULES } from "./helpers";

function readPkgJson(pkgDir: string) {
  return JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf-8"));
}

function assertPiExtension(pkgDir: string, pkgName: string) {
  it("is installed in node_modules", () => {
    expect(fs.existsSync(pkgDir), `${pkgName} not found at ${pkgDir}`).toBe(true);
  });

  it("has a pi.extensions array in package.json", () => {
    const pkg = readPkgJson(pkgDir);
    const exts = pkg.pi?.extensions;
    expect(exts, `${pkgName} missing pi.extensions`).toBeDefined();
    const arr = Array.isArray(exts) ? exts : [exts];
    expect(arr.length, `${pkgName} pi.extensions is empty`).toBeGreaterThan(0);
  });

  it("all pi.extensions entry points exist on disk", () => {
    const pkg = readPkgJson(pkgDir);
    const exts = Array.isArray(pkg.pi.extensions) ? pkg.pi.extensions : [pkg.pi.extensions];
    for (const ext of exts) {
      const fullPath = path.join(pkgDir, ext);
      const exists = fs.existsSync(fullPath) ||
        fs.existsSync(fullPath + ".ts") ||
        fs.existsSync(fullPath + ".js") ||
        fs.existsSync(path.join(fullPath, "index.ts")) ||
        fs.existsSync(path.join(fullPath, "index.js"));
      expect(exists, `entry point not found: ${ext} (resolved from ${pkgDir})`).toBe(true);
    }
  });
}

describe("pi-hermes-memory", () => {
  const pkgDir = path.join(NPM_MODULES, "pi-hermes-memory");
  assertPiExtension(pkgDir, "pi-hermes-memory");
});

describe("@hypabolic/pi-hypa", () => {
  const pkgDir = path.join(NPM_MODULES, "@hypabolic", "pi-hypa");
  assertPiExtension(pkgDir, "@hypabolic/pi-hypa");
});

describe("context-mode", () => {
  const pkgDir = path.join(NPM_MODULES, "context-mode");
  assertPiExtension(pkgDir, "context-mode");

  it("has a CLI binary that exists on disk", () => {
    const pkg = readPkgJson(pkgDir);
    expect(pkg.bin, "context-mode should declare a bin entry").toBeDefined();
    const binPath = typeof pkg.bin === "string" ? pkg.bin : Object.values(pkg.bin)[0] as string;
    expect(fs.existsSync(path.join(pkgDir, binPath)), `CLI binary missing: ${binPath}`).toBe(true);
  });
});

describe("@senad-d/observme", () => {
  const pkgDir = path.join(NPM_MODULES, "@senad-d", "observme");
  assertPiExtension(pkgDir, "@senad-d/observme");
});

describe("observme.yaml global config", () => {
  const configPath = path.join(REPO_ROOT, "observme.yaml");

  it("exists at repo root", () => {
    expect(fs.existsSync(configPath), "observme.yaml not found").toBe(true);
  });

  it("has the required top-level observme key", () => {
    const content = fs.readFileSync(configPath, "utf-8");
    const lines = content.split("\n").map((l) => l.trim());
    expect(lines.some((l) => l === "observme:"), "missing top-level 'observme:' key").toBe(true);
  });

  it("configures OTLP endpoint", () => {
    const content = fs.readFileSync(configPath, "utf-8");
    expect(content).toMatch(/endpoint:\s*(\$\{[^:]+:-)?http/);
  });

  it("enables all three signal types", () => {
    const content = fs.readFileSync(configPath, "utf-8");
    const enabledMatches = content.match(/enabled:\s*true/g);
    expect(enabledMatches, "should have multiple 'enabled: true' entries for signals").not.toBeNull();
    expect(enabledMatches!.length).toBeGreaterThanOrEqual(3);
  });

  it("has all capture flags set to false for privacy", () => {
    const content = fs.readFileSync(configPath, "utf-8");
    const captureSection = content.split("capture:")[1]?.split(/^\w/m)[0] ?? "";
    const falseFlags = captureSection.match(/:\s*false/g) ?? [];
    expect(falseFlags.length, "all capture flags should be false").toBeGreaterThanOrEqual(8);
  });

  it("has redaction enabled", () => {
    const content = fs.readFileSync(configPath, "utf-8");
    expect(content).toMatch(/redactionEnabled:\s*true/);
  });

  it("does not allow unsafe capture", () => {
    const content = fs.readFileSync(configPath, "utf-8");
    expect(content).toMatch(/allowUnsafeCapture:\s*false/);
  });
});

describe("npm/package.json dependencies", () => {
  const pkgPath = path.join(REPO_ROOT, "npm", "package.json");
  const settingsPath = path.join(REPO_ROOT, "settings.json");

  it("has a dependency for every npm: extension in settings.json", () => {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    const deps = Object.keys(pkg.dependencies || {});
    const settings = JSON.parse(fs.readFileSync(settingsPath, "utf-8"));
    const npmExts = (settings.extensions as string[])
      .filter((e: string) => e.startsWith("npm:"))
      .map((e: string) => e.replace("npm:", ""));

    for (const name of npmExts) {
      expect(deps, `npm/package.json missing dependency for settings.json extension: ${name}`).toContain(name);
    }
  });
});
