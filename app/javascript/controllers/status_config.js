// Shared status configuration — single source of truth for all JS controllers
export const statusConfig = {
  running:        { dotClass: 'dot-running',    badgeClass: 'badge-running',    label: 'Running',        pulse: true  },
  completed:      { dotClass: 'dot-completed',  badgeClass: 'badge-completed',  label: 'Completed',      pulse: false },
  failed:         { dotClass: 'dot-failed',     badgeClass: 'badge-failed',     label: 'Failed',         pulse: false },
  awaiting_input: { dotClass: 'dot-awaiting',   badgeClass: 'badge-awaiting',   label: 'Awaiting Input', pulse: false },
  pending:        { dotClass: 'dot-pending',    badgeClass: 'badge-pending',    label: 'Pending',        pulse: false },
  cancelled:      { dotClass: 'dot-cancelled',  badgeClass: 'badge-cancelled',  label: 'Cancelled',      pulse: false },
  error:          { dotClass: 'dot-error',      badgeClass: 'badge-error',      label: 'Error',          pulse: false }
}

export const dotColors = {
  running: "dot-running", completed: "dot-completed", failed: "dot-failed",
  awaiting_input: "dot-awaiting", pending: "dot-pending",
  cancelled: "dot-cancelled", error: "dot-error"
}

export const badgeColors = {
  running: "badge-running", completed: "badge-completed", failed: "badge-failed",
  awaiting_input: "badge-awaiting", pending: "badge-pending",
  cancelled: "badge-cancelled", error: "badge-error"
}

export const labels = {
  running: "Running", completed: "Completed", failed: "Failed",
  awaiting_input: "Awaiting Input", pending: "Pending",
  cancelled: "Cancelled", error: "Error"
}
