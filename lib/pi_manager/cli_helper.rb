require "open3"
require "timeout"

module PiManager
  class CliHelper
    # Statuses considered "active" — can be cancelled, shown as in-progress
    ACTIVE_STATUSES = %w[running pending awaiting_input].freeze

    Result = Struct.new(:stdout, :stderr, :status, :success?, :id, :approved, :rejected, :reason, keyword_init: true)

    class Error < StandardError
      attr_reader :stderr, :status, :id

      def initialize(message = nil, stderr: nil, status: nil, id: nil)
        @stderr = stderr
        @status = status
        @id = id
        super(message || stderr || "CLI error")
      end
    end

    attr_accessor :cli_path, :cache

    def initialize(cli_path: "bob_26", cache: Rails.cache)
      @cli_path = cli_path
      @cache = cache
    end

    def execute(command, *args)
      Timeout.timeout(30) do
        stdout, stderr, status = Open3.capture3(cli_path, command, *args)
        Result.new(
          stdout: stdout,
          stderr: stderr,
          status: status.exitstatus,
          success?: status.success?
        )
      end
    rescue Timeout::Error
      Result.new(stdout: "", stderr: "CLI timed out after 30 seconds", status: 124, success?: false)
    rescue Errno::ENOENT => e
      Result.new(stdout: "", stderr: "CLI not found: #{cli_path} - #{e.message}", status: 127, success?: false)
    rescue StandardError => e
      Result.new(stdout: "", stderr: "Error executing CLI: #{e.message}", status: 1, success?: false)
    end

    # ── Executions ────────────────────────────────────────────────

    def executions
      cached = @cache.read("cli/executions/#{cli_path}")
      return cached unless cached.nil?

      result = execute("executions")
      return [] unless result.success?

      data = result.stdout.each_line.filter_map do |line|
        line_stripped = line.strip
        next if line_stripped.empty?
        next if line_stripped.start_with?("ID", "--", "─", "Totals:", "Details:", "Attach:")

        parts = line_stripped.split(/\s{2,}/)
        next if parts.length < 5

        {
          id: parts[0],
          status: parts[1],
          command: parts[2],
          project: parts[3],
          elapsed_time: parts[4],
          active_node: parts[5]
        }
      end

      @cache.write("cli/executions/#{cli_path}", data, expires_in: 3.seconds)
      data
    end

    # ── Execution Status ──────────────────────────────────────────

    def execution_status(id)
      result = execute("status", id.to_s)

      unless result.success?
        return {
          id: id.to_s, status: "unknown", command: nil,
          project: nil, elapsed_time: nil, graph_name: nil,
          working_directory: nil, active_node: nil, error: result.stderr
        }
      end

      parsed = {}
      result.stdout.each_line do |line|
        key, value = line.strip.split(":", 2)
        parsed[key.strip.downcase.tr(" ", "_")] = value&.strip if key && value
      end

      # Parse project name from "Path/Name (#ID)" format
      project_str = parsed["project"] || ""
      project_name = project_str.match(/\(#(\d+)\)/) ? project_str.split("(").first&.strip : project_str

      {
        id: parsed["execution"] || id.to_s,
        status: (parsed["status"] || "unknown").downcase,
        command: parsed["command"],
        project: project_name || parsed["project"],
        elapsed_time: parsed["elapsed"],
        graph_name: nil,
        working_directory: parsed["directory"],
        active_node: parsed["active_step"],
        timestamp: nil,
        error: nil
      }
    end

    # ── Approve / Reject ──────────────────────────────────────────

    def approve(id)
      result = execute("approve", id.to_s)
      result.id = id.to_s
      result.approved = result.success?
      result
    end

    def reject(id, reason)
      reason_str = reason.to_s.strip
      raise ArgumentError, "Reason cannot be blank" if reason_str.empty?
      raise ArgumentError, "Reason too long (max 500 characters)" if reason_str.length > 500

      result = execute("reject", id.to_s, reason_str)
      result.id = id.to_s
      result.rejected = result.success?
      result.reason = reason_str
      result
    end

    # ── Logs ──────────────────────────────────────────────────────

    def logs(id)
      execute("logs", id.to_s)
    end

    # ── Project Executions ────────────────────────────────────────

    def project_executions(project_name)
      all = executions.select { |e| e[:project] == project_name }
      active = all.select { |e| ACTIVE_STATUSES.include?(e[:status].to_s) }
      { all: all, active: active }
    end

    # ── Projects ──────────────────────────────────────────────────

    def projects
      cached = @cache.read("cli/projects/#{cli_path}")
      return cached unless cached.nil?

      result = execute("projects")
      return [] unless result.success?

      data = result.stdout.each_line.filter_map do |line|
        line_stripped = line.strip
        next if line_stripped.empty?
        next if line_stripped.start_with?("ID", "--", "─") || line_stripped.match?(/^\d+ project/) || line_stripped.start_with?("Templates:")

        parts = line_stripped.split(/\s{2,}/)
        next if parts.length < 3

          {
            id: parts[0],
            name: parts[1],
            path: parts[3] || parts[2],
            execution_count: nil,
            latest_status: nil,
            executions: nil
          }
      end

      @cache.write("cli/projects/#{cli_path}", data, expires_in: 10.seconds)
      data
    end

    # ── Cancel / Launch ──────────────────────────────────────────

    def cancel(id)
      execute("cancel", id.to_s)
    end

    def launch(command:, prompt:, directory: nil)
      args = [ command.to_s ]
      args << "--prompt" << prompt.to_s if prompt.present?
      args << "--directory" << directory.to_s if directory.present?
      execute("run", *args)
    end
  end
end
