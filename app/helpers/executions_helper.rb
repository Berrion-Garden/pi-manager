module ExecutionsHelper
  # Filter chips for the status filter toolbar
  FILTER_CHIPS = [
    [ "all", "All" ],
    [ "running", "Running" ],
    [ "awaiting_input", "Gate" ],
    [ "failed", "Failed" ],
    [ "completed", "Done" ],
    [ "cancelled", "Cancelled" ]
  ].freeze

  # Status colors matching the design spec:
  # running = emerald, failed = red, awaiting_input = violet,
  # pending = amber, completed = emerald, cancelled = slate
  STATUS_DOT_CLASSES = {
    "running"        => "dot-running",
    "completed"      => "dot-completed",
    "failed"         => "dot-failed",
    "awaiting_input" => "dot-awaiting",
    "pending"        => "dot-pending",
    "cancelled"      => "dot-cancelled",
    "error"          => "dot-error"
  }.freeze

  # Badge backgrounds for inline status badges
  STATUS_BADGE_CLASSES = {
    "running"        => "badge-running",
    "completed"      => "badge-completed",
    "failed"         => "badge-failed",
    "awaiting_input" => "badge-awaiting",
    "pending"        => "badge-pending",
    "cancelled"      => "badge-cancelled",
    "error"          => "badge-error"
  }.freeze

  STATUS_LABELS = {
    "completed"      => "Completed",
    "running"        => "Running",
    "failed"         => "Failed",
    "awaiting_input" => "Awaiting Input",
    "pending"        => "Pending",
    "cancelled"      => "Cancelled",
    "error"          => "Error"
  }.freeze

  def status_dot_class(status)
    STATUS_DOT_CLASSES[status.to_s] || "dot-unknown"
  end

  def status_badge_class(status)
    STATUS_BADGE_CLASSES[status.to_s] || "badge-unknown"
  end

  def status_label(status)
    STATUS_LABELS[status.to_s] || status.to_s.humanize
  end

  def running?(status)
    status.to_s == "running"
  end

  def awaiting_input?(status)
    status.to_s == "awaiting_input"
  end

  def can_cancel?(status)
    PiManager::CliHelper::ACTIVE_STATUSES.include?(status.to_s)
  end
end
