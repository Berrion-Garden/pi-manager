require "open3"
require "timeout"

module PiManager
  class CliHelper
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

    attr_accessor :cli_path

    def initialize(cli_path: "bob_26")
      @cli_path = cli_path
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
      Result.new(
        stdout: "",
        stderr: "CLI timed out after 30 seconds",
        status: 124,
        success?: false
      )
    rescue Errno::ENOENT => e
      Result.new(
        stdout: "",
        stderr: "CLI not found: #{cli_path} - #{e.message}",
        status: 127,
        success?: false
      )
    # Catching StandardError for infrastructure availability failures (CLI binary issues, permissions, etc.)
    rescue StandardError => e
      Result.new(
        stdout: "",
        stderr: "Error executing CLI: #{e.message}",
        status: 1,
        success?: false
      )
    end

    def executions
      result = execute("executions")
      return [] unless result.success?

      result.stdout.each_line.filter_map do |line|
        line = line.strip
        next if line.empty? || line.start_with?("ID", "==", "-", "──")

        parts = line.split(/\s{2,}/)
        if parts.length >= 3
          {
            id: parts[0],
            status: parts[1],
            command: parts[2]
          }
        end
      end
    end

    def execution_status(id)
      result = execute("execution", "status", id.to_s)

      unless result.success?
        return {
          id: id.to_s,
          status: "unknown",
          command: nil,
          project: nil,
          timestamp: nil,
          graph_name: nil,
          working_directory: nil,
          active_node: nil,
          error: result.stderr
        }
      end

      parsed = {}
      result.stdout.each_line do |line|
        key, value = line.strip.split(":", 2)
        parsed[key.strip.downcase.tr(" ", "_")] = value&.strip if key && value
      end

      {
        id: parsed["id"] || id.to_s,
        status: parsed["status"] || "unknown",
        command: parsed["command"],
        project: parsed["project"],
        timestamp: parsed["timestamp"],
        graph_name: parsed["graph_name"],
        working_directory: parsed["working_directory"],
        active_node: parsed["active_node"],
        error: nil
      }
    end

    def approve(id)
      result = execute("execution", "approve", id.to_s)
      result.id = id.to_s
      result.approved = result.success?
      result
    end

    def reject(id, reason)
      reason_str = reason.to_s.strip
      raise ArgumentError, "Reason cannot be blank" if reason_str.empty?
      raise ArgumentError, "Reason too long (max 500 characters)" if reason_str.length > 500

      result = execute("execution", "reject", id.to_s, reason_str)
      result.id = id.to_s
      result.rejected = result.success?
      result.reason = reason_str
      result
    end

    def logs(id)
      execute("execution", "logs", id.to_s)
    end

    def projects
      result = execute("projects")
      return [] unless result.success?

      result.stdout.each_line.filter_map do |line|
        line = line.strip
        next if line.empty? || line.start_with?("Name", "==", "-", "──")

        parts = line.split(/\s{2,}/)
        if parts.length >= 4
          {
            name: parts[0],
            path: parts[1],
            execution_count: parts[2],
            latest_status: parts[3]
          }
        end
      end
    end

    def doctor
      execute("doctor")
    end
  end
end
