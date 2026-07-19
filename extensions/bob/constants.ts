/**
 * Shared constants for the bob_26 integration layer.
 * Used by the extension, tests, and agent prompts.
 */

export const BOB_COMMANDS = {
  BUILD: "build",
  DEBUG: "debug",
  PLAN: "plan",
  CHAT: "chat",
  RESEARCH: "research",
  DESIGN: "design",
  MILESTONE: "milestone",
  EXECUTE: "execute",
} as const;

export type BobCommand = (typeof BOB_COMMANDS)[keyof typeof BOB_COMMANDS];

export const GATED_COMMANDS = new Set<BobCommand>([
  BOB_COMMANDS.BUILD,
  BOB_COMMANDS.DEBUG,
  BOB_COMMANDS.PLAN,
  BOB_COMMANDS.DESIGN,
]);

export const GATELESS_COMMANDS = new Set<BobCommand>([
  BOB_COMMANDS.CHAT,
  BOB_COMMANDS.RESEARCH,
  BOB_COMMANDS.MILESTONE,
  BOB_COMMANDS.EXECUTE,
]);

export const EVENT_TYPES = {
  FOLLOWING: "following",
  STATUS_CHANGE: "status_change",
  AGENT_OUTPUT: "agent_output",
  REVIEW_GATE: "review_gate",
  COMPLETED: "completed",
  FAILED: "failed",
  CANCELLED: "cancelled",
} as const;

export type EventType = (typeof EVENT_TYPES)[keyof typeof EVENT_TYPES];

export const TERMINAL_EVENTS = new Set<EventType>([
  EVENT_TYPES.COMPLETED,
  EVENT_TYPES.FAILED,
  EVENT_TYPES.CANCELLED,
]);

export const EXIT_CODES = {
  SUCCESS: 0,
  FAILED: 1,
  USAGE_ERROR: 2,
  UNREACHABLE: 3,
  REVIEW_GATE: 10,
} as const;

export const EXEC_STATUSES = {
  PENDING: "pending",
  RUNNING: "running",
  AWAITING_INPUT: "awaiting_input",
  COMPLETED: "completed",
  FAILED: "failed",
  CANCELLED: "cancelled",
} as const;

export type ExecStatus = (typeof EXEC_STATUSES)[keyof typeof EXEC_STATUSES];

export const TOOL_NAMES = {
  RUN: "bob_26_run",
  APPROVE: "bob_26_approve",
  REJECT: "bob_26_reject",
  LOGS: "bob_26_logs",
  ACTIVE: "bob_26_active",
  CANCEL: "bob_26_cancel",
} as const;

export type ToolName = (typeof TOOL_NAMES)[keyof typeof TOOL_NAMES];

export const ALL_TOOL_NAMES: ToolName[] = Object.values(TOOL_NAMES);

export const TIMEOUTS = {
  QUICK_MS: 30_000,
  FOLLOW_MS: 2 * 60 * 60_000,
} as const;

export const PROJECTS_ROOT = "/home/kyle/projects/";
