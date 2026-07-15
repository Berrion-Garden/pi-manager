module ExecutionsHelper
  STATUS_DOT_CLASSES = {
    "completed" => "bg-green-500",
    "running"   => "bg-blue-500",
    "failed"    => "bg-red-500",
    "pending"   => "bg-yellow-500",
    "approved"  => "bg-green-500",
    "rejected"  => "bg-red-500",
    "error"     => "bg-red-500"
  }.freeze

  STATUS_LABELS = {
    "completed" => "Completed",
    "running"   => "Running",
    "failed"    => "Failed",
    "pending"   => "Pending",
    "approved"  => "Approved",
    "rejected"  => "Rejected",
    "error"     => "Error"
  }.freeze

  def status_dot_class(status)
    STATUS_DOT_CLASSES[status.to_s] || "bg-gray-500"
  end

  def status_label(status)
    STATUS_LABELS[status.to_s] || status.to_s.humanize
  end

  def format_timestamp(ts)
    return nil if ts.nil?

    time_ago_in_words(ts) + " ago"
  rescue ArgumentError, TypeError
    ts.to_s
  end

  def stats_from_executions(executions)
    return { gates: 0, errors: 0, running: 0, total: 0 } if executions.blank?

    {
      gates: executions.count { |e| e["status"] == "gates" || e[:status] == "gates" },
      errors: executions.count { |e| %w[failed error rejected].include?(e["status"] || e[:status]) },
      running: executions.count { |e| (e["status"] || e[:status]) == "running" },
      total: executions.size
    }
  end
end
