/**
 * Watchdog Extension — event-driven stall detection for pi-subagents.
 *
 * Subscribes to AgentSession events via pi-subagents' global registry,
 * resets a silence clock on semantic progress, and kills stalled agents.
 *
 * Zero LLM cost. Fully teardown-safe. Extensible via watchdog:stalled event.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const STALL_MS = 10 * 60_000;
const TOOL_STALL_MS = 20 * 60_000;
const COMPACTION_STALL_MS = 20 * 60_000;
const TICK_MS = 30_000;
const ATTACH_RETRY_MS = 500;
const ATTACH_MAX_RETRIES = 20;

type Phase = "starting" | "llm" | "tool" | "tool-done" | "between-turns" | "compacting";

const PROGRESS_EVENTS = new Set([
  "turn_start",
  "turn_end",
  "message_start",
  "message_update",
  "message_end",
  "tool_execution_start",
  "tool_execution_update",
  "tool_execution_end",
  "compaction_start",
  "compaction_end",
  "auto_retry_start",
  "auto_retry_end",
]);

interface TrackedAgent {
  id: string;
  description: string;
  lastProgressAt: number;
  startedAt: number;
  turns: number;
  phase: Phase;
  currentTool?: string;
  killPending?: boolean;
  unsub?: () => void;
  attachTimer?: ReturnType<typeof setTimeout>;
}

interface AgentRecord {
  status: string;
  description?: string;
  session?: { subscribe(fn: (event: any) => void): () => void };
}

interface AgentManager {
  getRecord(id: string): AgentRecord | undefined;
}

function getManager(): AgentManager | undefined {
  return (globalThis as any)[Symbol.for("pi-subagents:manager")];
}

function phaseFromEvent(type: string): Phase {
  switch (type) {
    case "turn_start": return "llm";
    case "turn_end": return "between-turns";
    case "message_start":
    case "message_update":
    case "message_end": return "llm";
    case "tool_execution_start":
    case "tool_execution_update": return "tool";
    case "tool_execution_end": return "tool-done";
    case "compaction_start":
    case "compaction_end": return "compacting";
    case "auto_retry_start":
    case "auto_retry_end": return "between-turns";
    default: return "llm";
  }
}

function stallThreshold(phase: Phase): number {
  if (phase === "tool") return TOOL_STALL_MS;
  if (phase === "compacting") return COMPACTION_STALL_MS;
  return STALL_MS;
}

export default function (pi: ExtensionAPI) {
  const tracked = new Map<string, TrackedAgent>();
  const knownIds = new Set<string>();
  let ticker: ReturnType<typeof setInterval> | undefined;
  const eventUnsubs: Array<() => void> = [];
  let shutdownUnsub: (() => void) | undefined;
  let managerWarned = false;

  function touch(agent: TrackedAgent, event: any) {
    agent.lastProgressAt = Date.now();
    agent.phase = phaseFromEvent(event.type);
    agent.killPending = false;
    if (event.type === "turn_end") agent.turns++;
    if (event.toolName) agent.currentTool = event.toolName;
  }

  function stopTickerIfIdle() {
    if (tracked.size === 0 && knownIds.size === 0 && ticker) {
      clearInterval(ticker);
      ticker = undefined;
    }
  }

  function attachToSession(id: string, description: string) {
    if (tracked.has(id)) return;

    const now = Date.now();
    const agent: TrackedAgent = {
      id,
      description,
      lastProgressAt: now,
      startedAt: now,
      turns: 0,
      phase: "starting",
    };
    tracked.set(id, agent);

    let retries = 0;

    const trySubscribe = () => {
      if (!tracked.has(id)) return;

      const manager = getManager();
      if (!manager) {
        if (!managerWarned) {
          console.warn("[watchdog] pi-subagents manager not available — deferring attach");
          managerWarned = true;
        }
        cleanup(id);
        return;
      }
      managerWarned = false;

      const record = manager.getRecord(id);
      if (!record || (record.status !== "running" && record.status !== "queued")) {
        cleanup(id);
        return;
      }
      if (!record.session) {
        if (++retries < ATTACH_MAX_RETRIES) {
          agent.attachTimer = setTimeout(trySubscribe, ATTACH_RETRY_MS);
        } else {
          console.warn(`[watchdog] Failed to attach to "${description}" after ${ATTACH_MAX_RETRIES} retries — untracking`);
          cleanup(id);
        }
        return;
      }

      agent.attachTimer = undefined;
      try {
        agent.unsub = record.session.subscribe((event: any) => {
          if (PROGRESS_EVENTS.has(event.type)) touch(agent, event);
        });
      } catch (err) {
        console.warn(`[watchdog] subscribe() threw for "${description}":`, (err as Error).message);
        cleanup(id);
      }
    };
    trySubscribe();

    if (!ticker) startTicker();
  }

  function onStall(agent: TrackedAgent) {
    const silenceMs = Date.now() - agent.lastProgressAt;
    const detail = agent.currentTool ? `, tool=${agent.currentTool}` : "";

    console.warn(
      `[watchdog] Agent stalled ${Math.round(silenceMs / 1000)}s — "${agent.description}" ` +
      `(turns=${agent.turns}, phase=${agent.phase}${detail})`,
    );

    pi.events.emit("watchdog:stalled", {
      id: agent.id,
      description: agent.description,
      silenceMs,
      turns: agent.turns,
      phase: agent.phase,
      currentTool: agent.currentTool,
      action: "kill",
    });

    pi.events.emit("subagents:rpc:stop", {
      requestId: crypto.randomUUID(),
      agentId: agent.id,
    });
  }

  function cleanup(id: string) {
    const agent = tracked.get(id);
    if (!agent) return;
    agent.unsub?.();
    if (agent.attachTimer) {
      clearTimeout(agent.attachTimer);
      agent.attachTimer = undefined;
    }
    tracked.delete(id);
    stopTickerIfIdle();
  }

  function discoverResumed() {
    const manager = getManager();
    if (!manager) return;
    for (const id of [...knownIds]) {
      if (tracked.has(id)) continue;
      const record = manager.getRecord(id);
      if (!record) {
        knownIds.delete(id);
        continue;
      }
      if (record.status === "running") {
        attachToSession(id, record.description ?? id);
      }
    }
  }

  function startTicker() {
    ticker = setInterval(() => {
      const manager = getManager();
      if (!manager) return;

      const now = Date.now();

      discoverResumed();

      for (const agent of [...tracked.values()]) {
        const record = manager.getRecord(agent.id);
        if (!record || record.status !== "running") {
          cleanup(agent.id);
          continue;
        }

        const silenceMs = now - agent.lastProgressAt;
        if (silenceMs >= stallThreshold(agent.phase)) {
          if (!agent.killPending) {
            agent.killPending = true;
            onStall(agent);
          }
        }
      }
    }, TICK_MS);
    ticker.unref();
  }

  function shutdown() {
    for (const id of [...tracked.keys()]) cleanup(id);
    knownIds.clear();
    if (ticker) {
      clearInterval(ticker);
      ticker = undefined;
    }
    for (const unsub of eventUnsubs) unsub();
    eventUnsubs.length = 0;
    shutdownUnsub?.();
    shutdownUnsub = undefined;
  }

  eventUnsubs.push(
    pi.events.on("subagents:created", (data: any) => {
      if (data?.id) knownIds.add(data.id);
    }),
    pi.events.on("subagents:started", (data: any) => {
      if (data?.id) {
        knownIds.add(data.id);
        attachToSession(data.id, data.description ?? data.id);
      }
    }),
    pi.events.on("subagents:completed", (data: any) => {
      if (data?.id) cleanup(data.id);
    }),
    pi.events.on("subagents:failed", (data: any) => {
      if (data?.id) cleanup(data.id);
    }),
    pi.events.on("subagents:compacted", (data: any) => {
      if (data?.id) {
        const agent = tracked.get(data.id);
        if (agent) {
          agent.lastProgressAt = Date.now();
          agent.phase = "compacting";
        }
      }
    }),
    pi.events.on("subagents:steered", (data: any) => {
      if (data?.id) {
        const agent = tracked.get(data.id);
        if (agent) {
          agent.lastProgressAt = Date.now();
        } else if (knownIds.has(data.id)) {
          const record = getManager()?.getRecord(data.id);
          if (record?.status === "running") {
            attachToSession(data.id, record.description ?? data.id);
          }
        }
      }
    }),
  );

  shutdownUnsub = pi.on("session_shutdown", shutdown);
}
