# frozen_string_literal: true

require "open3"
require "timeout"

module PiManager
  # CLI wrapper around `pi` CLI commands.
  # This is the ONLY data source — Pi CLI, nothing else.
  class CliHelper
    TIMEOUT = 30

    def initialize(cli_path: "pi", cache: Rails.cache)
      @cli_path = cli_path
      @cache = cache
    end

    # Returns array of extension hashes parsed from `pi list`
    def extensions
      cache_key = "cli/extensions"
      cached = @cache.read(cache_key)
      return cached if cached

      output = execute("list")

      result = parse_extension_list(output)
      @cache.write(cache_key, result, expires_in: 10.seconds)
      result
    rescue StandardError => e
      Rails.logger.error("[CliHelper] extensions failed: #{e.message}")
      []
    end

    # Install an extension source
    def install(source)
      execute("install", source)
    end

    # Remove an extension source
    def remove(source)
      execute("remove", source)
    end

    # Update pi or an extension
    def update(target = nil)
      if target
        execute("update", target)
      else
        execute("update")
      end
    end

    private

    def execute(*args)
      cmd = [ @cli_path, *args ]
      Rails.logger.debug("[CliHelper] exec: #{cmd.join(" ")}")

      stdout, stderr, status = Timeout.timeout(TIMEOUT) do
        Open3.capture3(*cmd)
      end

      unless status.success?
        Rails.logger.warn("[CliHelper] command failed (exit=#{status.exitstatus}): #{cmd.join(" ")}")
        raise "pi CLI exited with status #{status.exitstatus}: #{stderr.strip}"
      end

      stdout
    rescue Timeout::Error
      Rails.logger.error("[CliHelper] timeout after #{TIMEOUT}s: #{cmd.join(" ")}")
      raise "pi CLI timed out after #{TIMEOUT}s"
    end

    def parse_extension_list(output)
      # pi list output format:
      #   User packages:
      #     npm:@tintinweb/pi-subagents
      #       /home/kyle/.pi/agent/npm/node_modules/@tintinweb/pi-subagents
      #   System packages:
      #     ...
      extensions = []
      current_source = nil

      output.each_line do |line|
        line = line.rstrip
        next if line.empty?

        if line.match?(/^[A-Za-z]+\s+packages:\s*$/)
          current_source = line.split.first.downcase
          next
        end

        if line.start_with?("  ") && !line.start_with?("    ")
          # Extension name line: "  npm:@tintinweb/pi-subagents"
          name = line.strip
          type = name.include?(":") ? name.split(":").first : "local"
          extensions << {
            name: name,
            type: type,
            source: current_source || "unknown",
            path: nil
          }
        elsif line.start_with?("    ")
          # Path line: "    /home/kyle/.pi/agent/npm/node_modules/..."
          path = line.strip
          extensions.last[:path] = path if extensions.any?
        end
      end

      extensions
    end
  end
end
