module ExecutionsHelper
  # Status colors matching the design spec:
  # running = emerald, failed = red, awaiting_input = violet,
  # pending = amber, completed = emerald, cancelled = slate
  STATUS_DOT_CLASSES = {
    "running"        => "bg-emerald-500",
    "completed"      => "bg-emerald-500",
    "failed"         => "bg-red-500",
    "awaiting_input" => "bg-violet-500",
    "pending"        => "bg-amber-500",
    "cancelled"      => "bg-slate-500",
    "error"          => "bg-red-500"
  }.freeze

  # Badge backgrounds for inline status badges
  STATUS_BADGE_CLASSES = {
    "running"        => "bg-emerald-500/10 text-emerald-400",
    "completed"      => "bg-emerald-500/10 text-emerald-400",
    "failed"         => "bg-red-500/10 text-red-400",
    "awaiting_input" => "bg-violet-500/10 text-violet-400",
    "pending"        => "bg-amber-500/10 text-amber-400",
    "cancelled"      => "bg-slate-500/10 text-slate-400",
    "error"          => "bg-red-500/10 text-red-400"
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
    STATUS_DOT_CLASSES[status.to_s] || "bg-gray-500"
  end

  def status_badge_class(status)
    STATUS_BADGE_CLASSES[status.to_s] || "bg-gray-500/10 text-gray-400"
  end

  def status_label(status)
    STATUS_LABELS[status.to_s] || status.to_s.humanize
  end

  def format_timestamp(ts)
    return nil if ts.nil?
    return ts.to_s unless ts.respond_to?(:to_time)

    time_ago_in_words(ts) + " ago"
  rescue ArgumentError, TypeError
    ts.to_s
  end

  def running?(status)
    status.to_s == "running"
  end

  def awaiting_input?(status)
    status.to_s == "awaiting_input"
  end

  def can_cancel?(status)
    %w[running pending].include?(status.to_s)
  end

  def stats_from_executions(executions)
    ExecutionStatsService.call(executions)
  end
end
