/**
 * A2A Extension — Hub-brokered agent communication.
 *
 * All messages route through the central hub. Agents discover each other
 * via the hub's registry. No mDNS, no P2P, no local networking.
 *
 * Config: ~/.pi/agent/a2a.json
 *   { "name": "...", "role": "...", "hub": "https://...", "secret": "..." }
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import * as crypto from "node:crypto";

interface A2aConfig {
  name: string;
  role: string;
  hub: string;
  secret: string;
}

interface RpcResponse {
  jsonrpc?: string;
  id?: string;
  result?: unknown;
  error?: { code?: number; message?: string };
}

const RPC_TIMEOUT_MS = 30_000;

function expandEnv(s: string): string {
  return s.replace(/\$\{(\w+)\}/g, (_, name) => process.env[name] ?? "");
}

interface ConfigResult {
  config: A2aConfig | null;
  error?: string;
}

function loadConfig(): ConfigResult {
  const p = path.join(os.homedir(), ".pi", "agent", "a2a.json");
  if (!fs.existsSync(p)) return { config: null };
  try {
    const raw = JSON.parse(fs.readFileSync(p, "utf8"));
    const name = String(raw.name ?? "").trim();
    const role = String(raw.role ?? "").trim();
    const hub = expandEnv(String(raw.hub ?? "")).trim().replace(/\/$/, "");
    const secret = expandEnv(String(raw.secret ?? "")).trim();
    const missing = [
      !name && "name",
      !role && "role",
      !hub && "hub",
      !secret && "secret (check PI_A2A_SECRET env var)",
    ].filter(Boolean);
    if (missing.length > 0) {
      return { config: null, error: `a2a.json missing fields: ${missing.join(", ")}` };
    }
    return { config: { name, role, hub, secret } };
  } catch (err) {
    return { config: null, error: `a2a.json parse error: ${(err as Error).message}` };
  }
}

let config: A2aConfig | null = null;
let configError: string | undefined;

async function rpc(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
  if (!config) throw new Error("A2A not configured");

  let res: Response;
  try {
    res = await fetch(`${config.hub}/rpc`, {
      method: "POST",
      signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.secret}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: crypto.randomUUID(),
        method,
        params,
      }),
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new Error(`Hub request timed out (${RPC_TIMEOUT_MS / 1000}s)`);
    }
    throw new Error(`Hub unreachable: ${err instanceof Error ? err.message : String(err)}`);
  }

  const raw = await res.text();
  let body: RpcResponse;
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(`Hub returned non-JSON (HTTP ${res.status}): ${raw.slice(0, 120)}`);
  }

  if (body.error) {
    throw new Error(body.error.message ?? `RPC error ${body.error.code}`);
  }
  if (!res.ok) {
    throw new Error(`Hub returned HTTP ${res.status}`);
  }
  return body.result;
}

function ok(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

function fail(text: string) {
  return { content: [{ type: "text" as const, text }], isError: true };
}

function configErrorMessage(): string {
  if (configError) return `A2A config error: ${configError}`;
  return "A2A not configured. Create ~/.pi/agent/a2a.json with: name, role, hub, secret";
}

export default function (pi: ExtensionAPI) {
  pi.on("session_start", () => {
    const result = loadConfig();
    config = result.config;
    configError = result.error;
    if (configError) {
      console.warn(`[a2a] ${configError}`);
    }
    if (!config) return;
    rpc("RegisterAgent", { name: config.name, role: config.role }).catch((err) => {
      console.warn("[a2a] Registration failed (non-blocking):", (err as Error).message);
    });
  });

  pi.registerTool({
    name: "a2a_peers",
    label: "A2A Peers",
    description: "List agents registered with the communication hub and their roles.",
    promptSnippet: "See who's available to message",
    promptGuidelines: [
      "Call this before a2a_send to get valid recipient names.",
      "Shows all agents except yourself. 'lastSeen' indicates when they last registered.",
    ],
    parameters: Type.Object({}),
    async execute() {
      if (!config) return fail(configErrorMessage());
      try {
        const result = (await rpc("ListAgents")) as {
          agents?: Array<{ name: string; role: string; last_seen?: string }>;
        };
        const agents = result?.agents ?? [];
        const others = agents.filter((a) => a.name !== config!.name);
        if (others.length === 0) return ok("No other agents registered.");
        const lines = others.map((a) => {
          let entry = `• ${a.name}`;
          if (a.role) entry += ` — ${a.role}`;
          return entry;
        });
        return ok(`Agents:\n${lines.join("\n")}`);
      } catch (err) {
        return fail(`a2a_peers failed: ${(err as Error).message}`);
      }
    },
  });

  pi.registerTool({
    name: "a2a_send",
    label: "A2A Send",
    description:
      "Send a message to another agent. Use kind='request' when you need a response, 'message' for fire-and-forget.",
    promptSnippet: "Send a message to an agent",
    promptGuidelines: [
      "Call a2a_peers first to get valid recipient names.",
      "'to' must be exactly one agent name from a2a_peers.",
      "kind='request' creates a task the recipient must complete. kind='message' is informational only.",
      "Returns a task ID you can check later with a2a_status.",
      "Each call creates a new conversation thread. To continue a thread, pass the same context_id.",
    ],
    parameters: Type.Object({
      to: Type.String({ description: "Recipient agent name" }),
      subject: Type.String({ description: "Brief subject line" }),
      body: Type.String({ description: "Message content" }),
      kind: Type.Optional(
        Type.Union([Type.Literal("request"), Type.Literal("message")], {
          description: "request = needs response, message = informational (default: request)",
        })
      ),
      context_id: Type.Optional(
        Type.String({ description: "Thread ID for continuing a conversation (omit for new thread)" })
      ),
    }),
    async execute(_id, params) {
      if (!config) return fail(configErrorMessage());
      try {
        const kind = params.kind || "request";
        const contextId = params.context_id || crypto.randomUUID();
        const result = (await rpc("SendMessage", {
          message: {
            messageId: crypto.randomUUID(),
            role: "user",
            contextId,
            parts: [{ text: params.body }],
            metadata: {
              kind,
              subject: params.subject,
              from: config.name,
              to: params.to.trim(),
            },
          },
        })) as { task?: { id?: string } };
        const taskId = result?.task?.id;
        if (!taskId) return fail("Send succeeded but hub response missing task ID.");
        return ok(`Sent to ${params.to}. Task: ${taskId}`);
      } catch (err) {
        return fail(`a2a_send failed: ${(err as Error).message}`);
      }
    },
  });

  pi.registerTool({
    name: "a2a_inbox",
    label: "A2A Inbox",
    description: "Check for pending messages/tasks addressed to you.",
    promptSnippet: "Check incoming messages",
    promptGuidelines: [
      "Shows tasks with state WORKING that are waiting for your response.",
      "Use a2a_read to see full message body, then a2a_reply to complete the task.",
    ],
    parameters: Type.Object({}),
    async execute() {
      if (!config) return fail(configErrorMessage());
      try {
        const result = (await rpc("GetPendingTasks", { recipient: config.name })) as {
          tasks?: Array<{ id: string; status?: { message?: { metadata?: { from?: string; subject?: string } } } }>;
        };
        const tasks = result?.tasks ?? [];
        if (tasks.length === 0) return ok("Inbox empty.");
        const lines = tasks.map((t) => {
          const from = t.status?.message?.metadata?.from || "unknown";
          const subject = t.status?.message?.metadata?.subject || "(no subject)";
          return `• [${t.id}] from ${from}: ${subject}`;
        });
        return ok(`${tasks.length} pending:\n${lines.join("\n")}`);
      } catch (err) {
        return fail(`a2a_inbox failed: ${(err as Error).message}`);
      }
    },
  });

  pi.registerTool({
    name: "a2a_read",
    label: "A2A Read",
    description: "Read the full content of a task/message by its ID.",
    promptSnippet: "Read a message",
    promptGuidelines: [
      "Use the task_id from a2a_inbox.",
      "Shows sender, subject, and full message body.",
    ],
    parameters: Type.Object({
      task_id: Type.String({ description: "Task ID from a2a_inbox" }),
    }),
    async execute(_id, params) {
      if (!config) return fail(configErrorMessage());
      try {
        const result = (await rpc("GetTask", { id: params.task_id })) as {
          status?: { message?: { metadata?: { from?: string; subject?: string }; parts?: Array<{ text?: string }> } };
        };
        const msg = result?.status?.message;
        if (!msg) return fail(`Task ${params.task_id} has no message body.`);
        const from = msg.metadata?.from || "unknown";
        const subject = msg.metadata?.subject || "";
        const body = msg.parts?.map((p) => p.text).filter(Boolean).join("\n") || "";
        return ok(`From: ${from}\nSubject: ${subject}\n\n${body}`);
      } catch (err) {
        return fail(`a2a_read failed: ${(err as Error).message}`);
      }
    },
  });

  pi.registerTool({
    name: "a2a_reply",
    label: "A2A Reply",
    description: "Complete a task by sending back a result. Marks the task as done.",
    promptSnippet: "Reply to a message",
    promptGuidelines: [
      "Use this to respond to a request from a2a_inbox.",
      "Can only be called ONCE per task. Double-reply will error.",
      "After reply, the task moves to COMPLETED state permanently.",
    ],
    parameters: Type.Object({
      task_id: Type.String({ description: "Task ID to reply to" }),
      body: Type.String({ description: "Your response content" }),
    }),
    async execute(_id, params) {
      if (!config) return fail(configErrorMessage());
      try {
        await rpc("CompleteTask", {
          id: params.task_id,
          result: { parts: [{ text: params.body }] },
        });
        return ok(`Task ${params.task_id} completed.`);
      } catch (err) {
        return fail(`a2a_reply failed: ${(err as Error).message}`);
      }
    },
  });

  pi.registerTool({
    name: "a2a_status",
    label: "A2A Status",
    description: "Check the status of a previously sent message/task. Use to poll for responses to your requests.",
    promptSnippet: "Check if a sent request has been answered",
    promptGuidelines: [
      "Use the task_id returned by a2a_send.",
      "State WORKING means the recipient hasn't replied yet.",
      "State COMPLETED means the recipient has replied — the result body is shown.",
    ],
    parameters: Type.Object({
      task_id: Type.String({ description: "Task ID from a2a_send" }),
    }),
    async execute(_id, params) {
      if (!config) return fail(configErrorMessage());
      try {
        const result = (await rpc("GetTask", { id: params.task_id })) as {
          id?: string;
          status?: {
            state?: string;
            message?: { metadata?: { from?: string; subject?: string }; parts?: Array<{ text?: string }> };
            result?: { parts?: Array<{ text?: string }> };
          };
        };
        const state = result?.status?.state || "unknown";
        if (state === "TASK_STATE_COMPLETED") {
          const body = result?.status?.result?.parts?.map((p) => p.text).filter(Boolean).join("\n") || "(no body)";
          return ok(`Status: COMPLETED\n\nResult:\n${body}`);
        }
        return ok(`Status: ${state === "TASK_STATE_WORKING" ? "WORKING (awaiting response)" : state}`);
      } catch (err) {
        return fail(`a2a_status failed: ${(err as Error).message}`);
      }
    },
  });
}
