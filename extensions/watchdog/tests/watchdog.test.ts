/**
 * Watchdog Extension Tests — tests the real watchdog module with real timers
 * and real event handling logic. No mocking of the code under test.
 *
 * Uses vi.useFakeTimers() to control clock advancement (necessary to test
 * 10-minute stall thresholds without waiting 10 real minutes).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.useFakeTimers();

const TICK_MS = 30_000;

const emittedEvents: Array<{ channel: string; data: any }> = [];
const sessions = new Map<string, { subscribers: Array<(event: any) => void> }>();
const records = new Map<string, { status: string; session?: any }>();

function createSession(id: string) {
  const s = { subscribers: [] as Array<(event: any) => void> };
  sessions.set(id, s);
  return {
    subscribe(fn: (event: any) => void) {
      s.subscribers.push(fn);
      return () => { s.subscribers = s.subscribers.filter((f) => f !== fn); };
    },
  };
}

function emit(id: string, event: any) {
  const s = sessions.get(id);
  if (s) s.subscribers.forEach((fn) => fn(event));
}

(globalThis as any)[Symbol.for("pi-subagents:manager")] = {
  getRecord: (id: string) => records.get(id),
};

import watchdogExtension from "../index";

function loadWatchdog() {
  emittedEvents.length = 0;
  const eventHandlers = new Map<string, Function>();
  const sessionHandlers = new Map<string, Function>();
  const pi = {
    events: {
      on: (channel: string, handler: Function) => {
        eventHandlers.set(channel, handler);
        return () => { eventHandlers.delete(channel); };
      },
      emit: (channel: string, data: any) => { emittedEvents.push({ channel, data }); },
    },
    on: (event: string, handler: Function) => { sessionHandlers.set(event, handler); },
  };
  watchdogExtension(pi as any);
  return {
    start: (id: string, description?: string) => eventHandlers.get("subagents:started")!({ id, description: description ?? id }),
    complete: (id: string) => eventHandlers.get("subagents:completed")!({ id }),
    fail: (id: string) => eventHandlers.get("subagents:failed")!({ id }),
    compacted: (id: string) => eventHandlers.get("subagents:compacted")?.({ id }),
    shutdown: () => sessionHandlers.get("session_shutdown")?.(),
  };
}

function registerAgent(id: string, opts?: { noSession?: boolean; status?: string }) {
  const session = opts?.noSession ? undefined : createSession(id);
  records.set(id, { status: opts?.status ?? "running", session });
}

function stopRPCs() {
  return emittedEvents.filter((e) => e.channel === "subagents:rpc:stop");
}

function stallEvents() {
  return emittedEvents.filter((e) => e.channel === "watchdog:stalled");
}

describe("watchdog — stall detection fires after 10 minutes of silence", () => {
  beforeEach(() => { records.clear(); sessions.clear(); emittedEvents.length = 0; });
  afterEach(() => { vi.clearAllTimers(); });

  it("kills an agent with no progress after threshold", () => {
    const w = loadWatchdog();
    registerAgent("stalled");
    w.start("stalled");

    vi.advanceTimersByTime(10 * 60_000 + 30_000);

    const rpcs = stopRPCs();
    expect(rpcs.length).toBe(1);
    expect(rpcs[0].data.agentId).toBe("stalled");
    expect(rpcs[0].data.requestId).toBeDefined();
  });

  it("emits watchdog:stalled event before killing", () => {
    const w = loadWatchdog();
    registerAgent("stalled");
    w.start("stalled", "test stall agent");

    vi.advanceTimersByTime(10 * 60_000 + 30_000);

    const stalls = stallEvents();
    expect(stalls.length).toBe(1);
    expect(stalls[0].data.id).toBe("stalled");
    expect(stalls[0].data.description).toBe("test stall agent");
    expect(stalls[0].data.action).toBe("kill");
    expect(stalls[0].data.silenceMs).toBeGreaterThanOrEqual(10 * 60_000);
  });

  it("does NOT kill before 10 minutes", () => {
    const w = loadWatchdog();
    registerAgent("active");
    w.start("active");

    vi.advanceTimersByTime(9 * 60_000);
    expect(stopRPCs().length).toBe(0);
  });
});

describe("watchdog — progress signals reset the stall timer", () => {
  beforeEach(() => { records.clear(); sessions.clear(); emittedEvents.length = 0; });
  afterEach(() => { vi.clearAllTimers(); });

  const progressEvents = [
    { type: "turn_start" },
    { type: "turn_end" },
    { type: "message_start" },
    { type: "message_update" },
    { type: "message_end" },
    { type: "tool_execution_start", toolName: "bash" },
    { type: "tool_execution_update", toolName: "bash" },
    { type: "tool_execution_end", toolName: "bash" },
    { type: "compaction_start" },
    { type: "compaction_end" },
    { type: "auto_retry_start" },
  ];

  it.each(progressEvents)("'$type' resets the timer — agent survives past 10min total", (event) => {
    const w = loadWatchdog();
    registerAgent("worker");
    w.start("worker");

    vi.advanceTimersByTime(9 * 60_000);
    emit("worker", event);
    vi.advanceTimersByTime(9 * 60_000);

    expect(stopRPCs().length).toBe(0);
  });
});

describe("watchdog — tool-phase extended threshold (20 min)", () => {
  beforeEach(() => { records.clear(); sessions.clear(); emittedEvents.length = 0; });
  afterEach(() => { vi.clearAllTimers(); });

  it("agent in tool phase survives past 10 min (up to 20 min threshold)", () => {
    const w = loadWatchdog();
    registerAgent("builder");
    w.start("builder");

    emit("builder", { type: "tool_execution_start", toolName: "bash" });
    vi.advanceTimersByTime(15 * 60_000);

    expect(stopRPCs().length).toBe(0);
  });

  it("agent in tool phase is killed after 20 min silence", () => {
    const w = loadWatchdog();
    registerAgent("hung-tool");
    w.start("hung-tool");

    emit("hung-tool", { type: "tool_execution_start", toolName: "bash" });
    vi.advanceTimersByTime(20 * 60_000 + 30_000);

    expect(stopRPCs().length).toBe(1);
    expect(stopRPCs()[0].data.agentId).toBe("hung-tool");
  });

  it("tool_execution_update resets the 20 min window", () => {
    const w = loadWatchdog();
    registerAgent("streaming-tool");
    w.start("streaming-tool");

    emit("streaming-tool", { type: "tool_execution_start", toolName: "bash" });
    vi.advanceTimersByTime(19 * 60_000);
    emit("streaming-tool", { type: "tool_execution_update", toolName: "bash" });
    vi.advanceTimersByTime(19 * 60_000);

    expect(stopRPCs().length).toBe(0);
  });
});

describe("watchdog — compacted event resets timer via event bus", () => {
  beforeEach(() => { records.clear(); sessions.clear(); emittedEvents.length = 0; });
  afterEach(() => { vi.clearAllTimers(); });

  it("subagents:compacted resets the stall timer", () => {
    const w = loadWatchdog();
    registerAgent("compacting-agent");
    w.start("compacting-agent");

    vi.advanceTimersByTime(9 * 60_000);
    w.compacted("compacting-agent");
    vi.advanceTimersByTime(9 * 60_000);

    expect(stopRPCs().length).toBe(0);
  });
});

describe("watchdog — cleanup prevents false kills", () => {
  beforeEach(() => { records.clear(); sessions.clear(); emittedEvents.length = 0; });
  afterEach(() => { vi.clearAllTimers(); });

  it("completed agent is never killed", () => {
    const w = loadWatchdog();
    registerAgent("done");
    w.start("done");
    records.get("done")!.status = "completed";
    w.complete("done");

    vi.advanceTimersByTime(11 * 60_000);
    expect(stopRPCs().length).toBe(0);
  });

  it("failed agent is never killed", () => {
    const w = loadWatchdog();
    registerAgent("failed");
    w.start("failed");
    records.get("failed")!.status = "failed";
    w.fail("failed");

    vi.advanceTimersByTime(11 * 60_000);
    expect(stopRPCs().length).toBe(0);
  });

  it("agent whose record disappears is cleaned up silently", () => {
    const w = loadWatchdog();
    registerAgent("vanished");
    w.start("vanished");

    records.delete("vanished");
    vi.advanceTimersByTime(11 * 60_000);
    expect(stopRPCs().length).toBe(0);
  });
});

describe("watchdog — multi-agent isolation", () => {
  beforeEach(() => { records.clear(); sessions.clear(); emittedEvents.length = 0; });
  afterEach(() => { vi.clearAllTimers(); });

  it("only the stalled agent gets killed; active agent is untouched", () => {
    const w = loadWatchdog();
    registerAgent("active");
    registerAgent("stalled");
    w.start("active");
    w.start("stalled");

    for (let i = 0; i < 21; i++) {
      vi.advanceTimersByTime(30_000);
      emit("active", { type: "message_update" });
    }

    const rpcs = stopRPCs();
    expect(rpcs.length).toBe(1);
    expect(rpcs[0].data.agentId).toBe("stalled");
  });

  it("both stalled agents get killed independently", () => {
    const w = loadWatchdog();
    registerAgent("a");
    registerAgent("b");
    w.start("a");
    w.start("b");

    vi.advanceTimersByTime(10 * 60_000 + 30_000);

    const killed = stopRPCs().map((r) => r.data.agentId);
    expect(killed).toContain("a");
    expect(killed).toContain("b");
  });
});

describe("watchdog — attach retry with delayed session", () => {
  beforeEach(() => { records.clear(); sessions.clear(); emittedEvents.length = 0; });
  afterEach(() => { vi.clearAllTimers(); });

  it("attaches after session becomes available on retry", () => {
    const w = loadWatchdog();
    records.set("late", { status: "running", session: undefined });
    w.start("late");

    const session = createSession("late");
    records.set("late", { status: "running", session });

    vi.advanceTimersByTime(500);

    vi.advanceTimersByTime(9 * 60_000);
    emit("late", { type: "turn_end" });
    vi.advanceTimersByTime(9 * 60_000);

    expect(stopRPCs().length).toBe(0);
  });

  it("gives up after max retries — does NOT false-kill later", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const w = loadWatchdog();
    records.set("stuck", { status: "running", session: undefined });
    w.start("stuck");

    vi.advanceTimersByTime(20 * 500);
    vi.advanceTimersByTime(11 * 60_000);

    expect(stopRPCs().length).toBe(0);
    warnSpy.mockRestore();
  });

  it("cancelled attach retries do not fire after cleanup", () => {
    const w = loadWatchdog();
    records.set("cancelled", { status: "running", session: undefined });
    w.start("cancelled");
    w.complete("cancelled");

    vi.advanceTimersByTime(20 * 500);
    expect(stopRPCs().length).toBe(0);
  });
});

describe("watchdog — resume discovery (agents that bypass subagents:started)", () => {
  beforeEach(() => { records.clear(); sessions.clear(); emittedEvents.length = 0; });
  afterEach(() => { vi.clearAllTimers(); });

  it("discovers a resumed agent on next tick and tracks it", () => {
    const w = loadWatchdog();
    registerAgent("original");
    w.start("original");
    w.complete("original");

    // Agent resumes — goes back to "running" without subagents:started
    const session = createSession("original");
    records.set("original", { status: "running", session });

    // Next tick discovers it
    vi.advanceTimersByTime(TICK_MS);

    // Now send progress to prove it's tracked
    emit("original", { type: "message_update" });
    vi.advanceTimersByTime(9 * 60_000);

    expect(stopRPCs().length).toBe(0);
  });

  it("kills a resumed agent that stalls after discovery", () => {
    const w = loadWatchdog();
    registerAgent("resumed-stall");
    w.start("resumed-stall");
    w.complete("resumed-stall");

    records.set("resumed-stall", { status: "running", session: createSession("resumed-stall") });

    // Discovery tick + full stall period
    vi.advanceTimersByTime(TICK_MS + 10 * 60_000 + TICK_MS);

    expect(stopRPCs().length).toBe(1);
    expect(stopRPCs()[0].data.agentId).toBe("resumed-stall");
  });
});

describe("watchdog — session_shutdown teardown", () => {
  beforeEach(() => { records.clear(); sessions.clear(); emittedEvents.length = 0; });
  afterEach(() => { vi.clearAllTimers(); });

  it("shutdown clears all tracked agents", () => {
    const w = loadWatchdog();
    registerAgent("a");
    registerAgent("b");
    w.start("a");
    w.start("b");

    w.shutdown();

    vi.advanceTimersByTime(11 * 60_000);
    expect(stopRPCs().length).toBe(0);
  });

  it("shutdown is safe to call with no tracked agents", () => {
    const w = loadWatchdog();
    expect(() => w.shutdown()).not.toThrow();
  });

  it("after shutdown, new events do not create tracked agents", () => {
    const w = loadWatchdog();
    registerAgent("pre-shutdown");
    w.start("pre-shutdown");
    w.shutdown();

    registerAgent("post-shutdown");
    // start handler was unsubscribed — this throws because handler no longer exists
    expect(() => w.start("post-shutdown")).toThrow();
  });
});
