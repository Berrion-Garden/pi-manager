/**
 * Singleton Pi runtime for tests.
 *
 * Uses the REAL ModelRegistry loaded from the REAL models.json,
 * with REAL auth from the REAL AuthStorage. Every test that needs
 * model objects or provider calls imports from here.
 *
 * This is the same code path the production extension uses via ctx.modelRegistry.
 */
import * as path from "node:path";
import * as os from "node:os";

const PI_DIST = path.join(os.homedir(), ".local/lib/node_modules/@earendil-works/pi-coding-agent/dist/index.js");
const PI_AI_COMPAT = path.join(os.homedir(), ".local/lib/node_modules/@earendil-works/pi-coding-agent/node_modules/@earendil-works/pi-ai/dist/compat.js");

const AGENT_DIR = path.join(os.homedir(), ".pi", "agent");
const MODELS_JSON = path.join(AGENT_DIR, "models.json");

let _pi: any;
let _compat: any;

async function loadPi() {
  if (!_pi) _pi = await import(PI_DIST);
  return _pi;
}

async function loadCompat() {
  if (!_compat) _compat = await import(PI_AI_COMPAT);
  return _compat;
}

export async function getRegistry() {
  const pi = await loadPi();
  const authStorage = pi.AuthStorage.create();
  return pi.ModelRegistry.create(authStorage, MODELS_JSON);
}

export async function getComplete() {
  const compat = await loadCompat();
  return compat.complete as (model: any, request: any, opts: any) => Promise<any>;
}

export const PROVIDER = "berrion-garden";
export { AGENT_DIR, MODELS_JSON };
