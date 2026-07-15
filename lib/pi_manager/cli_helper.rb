require "open3"
require "ostruct"

module PiManager
  class CliHelper
    class Result < OpenStruct
      def success?
        self[:success?]
      end
    end

    attr_accessor :cli_path

    def initialize(cli_path: "bob_26")
      @cli_path = cli_path
    end

    def execute(command, *args)
      stdout, stderr, status = Open3.capture3(cli_path, command, *args)

      Result.new(
        stdout: stdout,
        stderr: stderr,
        status: status.exitstatus,
        success?: status.success?
      )
    rescue Errno::ENOENT => e
      Result.new(
        stdout: "",
        stderr: "CLI not found: #{cli_path} - #{e.message}",
        status: 127,
        success?: false
      )
    rescue => e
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
      return { id: id.to_s, status: "unknown", error: result.stderr } unless result.success?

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
        active_node: parsed["active_node"]
      }
    end

    def approve(id)
      result = execute("execution", "approve", id.to_s)
      result.id = id.to_s
      result.approved = result.success?
      result
    end

    def reject(id, reason)
      result = execute("execution", "reject", id.to_s, reason.to_s)
      result.id = id.to_s
      result.rejected = result.success?
      result.reason = reason.to_s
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
        if parts.length >= 2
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
      result = execute("doctor")
      result.stdout
    end
  end
end
