/**
 * bob_26 Extension — Native Pi tools wrapping the bob_26 CLI.
 *
 * Every tool call spawns the CLI as a subprocess. No HTTP API, no polling.
 * The CLI's NDJSON mode + exit-at-gate behavior provides clean event semantics:
 *   exit 0  → completed
 *   exit 1  → failed
 *   exit 10 → review gate (agent must approve/reject, then re-follow)
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { spawn } from "node:child_process";

import {
  BOB_COMMANDS,
  TOOL_NAMES,
  EVENT_TYPES,
  EXIT_CODES,
  TIMEOUTS,
  PROJECTS_ROOT,
  type BobCommand,
  type EventType,
} from "./constants.js";

const BOB = "bob_26";

function ok(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

function fail(text: string) {
  return { content: [{ type: "text" as const, text }], isError: true };
}

// ─── CLI helpers ────────────────────────────────────────────────────────────

interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  timedOut?: boolean;
}

function runCli(args: string[], timeoutMs = TIMEOUTS.QUICK_MS): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const proc = spawn(BOB, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      proc.kill("SIGTERM");
      setTimeout(() => {
        if (!proc.killed) proc.kill("SIGKILL");
      }, 5_000);
    }, timeoutMs);

    proc.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    proc.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    proc.on("close", (code) => {
      clearTimeout(timer);
      resolve({ exitCode: code ?? 1, stdout, stderr, timedOut: killed });
    });
    proc.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

// ─── NDJSON parsing ─────────────────────────────────────────────────────────

interface NdjsonEvent {
  type: string;
  execution_id?: number;
  [key: string]: unknown;
}

const VALID_COMMANDS = new Set<string>(Object.values(BOB_COMMANDS));

function parseNdjson(raw: string): NdjsonEvent[] {
  return raw
    .split("\n")
    .filter((line) => line.trim())
    .flatMap((line) => {
      try {
        return [JSON.parse(line.replace(/\r$/, "")) as NdjsonEvent];
      } catch {
        return [];
      }
    });
}

function formatFollowOutput(result: CliResult): string {
  if (result.timedOut) {
    const events = parseNdjson(result.stdout);
    const execId = events.find((e) => e.execution_id != null)?.execution_id;
    return JSON.stringify({
      type: EVENT_TYPES.FAILED,
      execution_id: execId,
      error: "Tool timed out. The execution may still be running — use bob_26_active to check, bob_26_cancel to stop it.",
      timed_out: true,
    });
  }

  const events = parseNdjson(result.stdout);

  const execId =
    events.find((e) => e.type === EVENT_TYPES.FOLLOWING)?.execution_id ??
    events.findLast((e) => e.execution_id != null)?.execution_id;

  const activity = events
    .filter((e) => e.type === EVENT_TYPES.AGENT_OUTPUT && e.summary)
    .map((e) => `${e.agent_name}: ${String(e.summary).slice(0, 300)}`);

  const terminalTypes: string[] = [
    EVENT_TYPES.REVIEW_GATE,
    EVENT_TYPES.COMPLETED,
    EVENT_TYPES.FAILED,
    EVENT_TYPES.CANCELLED,
  ];
  const terminal = events.findLast((e) => terminalTypes.includes(e.type));

  if (terminal) {
    const out: Record<string, unknown> = { execution_id: execId, ...terminal };
    if (activity.length) out.activity = activity;
    return JSON.stringify(out);
  }

  const type =
    result.exitCode === EXIT_CODES.REVIEW_GATE
      ? EVENT_TYPES.REVIEW_GATE
      : result.exitCode === EXIT_CODES.SUCCESS
        ? EVENT_TYPES.COMPLETED
        : EVENT_TYPES.FAILED;

  return JSON.stringify({
    type,
    execution_id: execId,
    ...(type === EVENT_TYPES.FAILED && { error: result.stderr || `exit ${result.exitCode}` }),
    ...(activity.length && { activity }),
  });
}

function cliError(err: unknown): string {
  if ((err as NodeJS.ErrnoException).code === "ENOENT") return "bob_26 CLI not found in PATH";
  return (err as Error).message;
}

// ─── Tool registration ─────────────────────────────────────────────────────

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: TOOL_NAMES.RUN,
    label: "bob_26 Run",
    description:
      "Launch a bob_26 agent graph and block until a review gate or terminal event. " +
      "Returns the event (review_gate, completed, or failed).",
    promptGuidelines: [
      "Returns review_gate (needs approve/reject), completed, or failed.",
      "For non-trivial work: build, debug, plan. chat is for trivial edits only.",
      `directory must be an absolute path under ${PROJECTS_ROOT}.`,
      `On review_gate: call ${TOOL_NAMES.LOGS} to inspect, then ${TOOL_NAMES.APPROVE} or ${TOOL_NAMES.REJECT}.`,
    ],
    parameters: Type.Object({
      command: Type.String({
        description:
          "build | debug | plan | chat | research | design | milestone | execute",
      }),
      prompt: Type.String({ description: "Task description for the agents" }),
      directory: Type.String({ description: "Absolute path to the project root" }),
    }),
    async execute(_id, params) {
      if (!VALID_COMMANDS.has(params.command)) {
        return fail(
          `Unknown command: ${params.command}. Valid: ${[...VALID_COMMANDS].join(", ")}`
        );
      }
      if (!params.directory.startsWith("/")) {
        return fail(`directory must be an absolute path, got: ${params.directory}`);
      }
      try {
        const result = await runCli([
          params.command,
          params.prompt,
          "--directory",
          params.directory,
          "--json",
        ], TIMEOUTS.FOLLOW_MS);
        return ok(formatFollowOutput(result));
      } catch (err) {
        return fail(cliError(err));
      }
    },
  });

  pi.registerTool({
    name: TOOL_NAMES.APPROVE,
    label: "bob_26 Approve",
    description:
      "Approve a review gate and block until the next event. " +
      "Returns the next review_gate, completed, or failed event.",
    promptGuidelines: [
      `Call after ${TOOL_NAMES.RUN} or a previous gate returns review_gate.`,
      `Use ${TOOL_NAMES.LOGS} first to inspect the work before approving.`,
      "After approval, this blocks until the next event — no separate follow needed.",
    ],
    parameters: Type.Object({
      execution_id: Type.Number({ description: "Execution ID" }),
    }),
    async execute(_id, params) {
      const id = String(params.execution_id);
      try {
        const approval = await runCli(["approve", id, "--json"]);
        if (approval.exitCode !== 0) {
          return fail(`Approve failed: ${approval.stderr || approval.stdout}`);
        }
        const result = await runCli(["follow", id, "--json"], TIMEOUTS.FOLLOW_MS);
        return ok(formatFollowOutput(result));
      } catch (err) {
        return fail(cliError(err));
      }
    },
  });

  pi.registerTool({
    name: TOOL_NAMES.REJECT,
    label: "bob_26 Reject",
    description:
      "Reject a review gate with feedback and block until the next event. " +
      "The current phase re-runs with your feedback.",
    promptGuidelines: [
      "Provide specific, actionable feedback — agents re-do the current phase.",
      "After rejection, this blocks until the next event — no separate follow needed.",
    ],
    parameters: Type.Object({
      execution_id: Type.Number({ description: "Execution ID" }),
      feedback: Type.String({ description: "What to fix or change" }),
    }),
    async execute(_id, params) {
      const id = String(params.execution_id);
      try {
        const rejection = await runCli(["reject", id, "--feedback", params.feedback, "--json"]);
        if (rejection.exitCode !== 0) {
          return fail(`Reject failed: ${rejection.stderr || rejection.stdout}`);
        }
        const result = await runCli(["follow", id, "--json"], TIMEOUTS.FOLLOW_MS);
        return ok(formatFollowOutput(result));
      } catch (err) {
        return fail(cliError(err));
      }
    },
  });

  pi.registerTool({
    name: TOOL_NAMES.LOGS,
    label: "bob_26 Logs",
    description:
      "Read agent output from an execution. Use before approve/reject to inspect work.",
    promptGuidelines: [
      `Call before ${TOOL_NAMES.APPROVE}/${TOOL_NAMES.REJECT} to inspect the work product.`,
      "Returns agent completions with summaries and pass/fail status.",
    ],
    parameters: Type.Object({
      execution_id: Type.Number({ description: "Execution ID" }),
      last_n: Type.Optional(
        Type.Number({ description: "Entries to show (default: 5)" })
      ),
    }),
    async execute(_id, params) {
      const args = ["logs", String(params.execution_id), "--json"];
      if (params.last_n != null) args.push("--last", String(params.last_n));
      try {
        const result = await runCli(args);
        if (result.exitCode !== 0) {
          return fail(result.stderr || result.stdout || "Failed to read logs");
        }
        return ok(result.stdout || "No output yet.");
      } catch (err) {
        return fail(cliError(err));
      }
    },
  });

  pi.registerTool({
    name: TOOL_NAMES.ACTIVE,
    label: "bob_26 Active",
    description: "List running, pending, or gated executions.",
    parameters: Type.Object({}),
    async execute() {
      try {
        const result = await runCli(["executions", "active", "--json"]);
        if (result.exitCode !== 0) {
          return fail(result.stderr || "Failed to list executions");
        }
        return ok(result.stdout || "No active executions.");
      } catch (err) {
        return fail(cliError(err));
      }
    },
  });

  pi.registerTool({
    name: TOOL_NAMES.CANCEL,
    label: "bob_26 Cancel",
    description: "Cancel a running execution.",
    parameters: Type.Object({
      execution_id: Type.Number({ description: "Execution ID to cancel" }),
    }),
    async execute(_id, params) {
      try {
        const result = await runCli([
          "cancel",
          String(params.execution_id),
          "--json",
        ]);
        if (result.exitCode !== 0) {
          return fail(result.stderr || result.stdout || "Cancel failed");
        }
        return ok(result.stdout || `Cancelled execution ${params.execution_id}.`);
      } catch (err) {
        return fail(cliError(err));
      }
    },
  });
}
