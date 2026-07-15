class ExecutionStatsService
  GATE_STATUSES = %w[awaiting_input].freeze
  ERROR_STATUSES = %w[failed error rejected].freeze
  RUNNING_STATUSES = %w[running].freeze

  def self.call(executions)
    new(executions).call
  end

  def initialize(executions)
    @executions = executions || []
  end

  def call
    {
      gates: count_by_status(GATE_STATUSES),
      errors: count_by_status(ERROR_STATUSES),
      running: count_by_status(RUNNING_STATUSES),
      total: @executions.size
    }
  end

  private

  def count_by_status(statuses)
    @executions.count { |e| statuses.include?(e["status"] || e[:status]) }
  end
end
