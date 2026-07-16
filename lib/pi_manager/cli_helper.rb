# frozen_string_literal: true

require "open3"
require "timeout"

module PiManager
  # CLI wrapper around `pi` CLI commands.
  # This is the ONLY data source — Pi CLI, nothing else.
  class CliHelper
    # Raised when the pi CLI binary is not found at the configured path.
    class CliNotAvailableError < StandardError; end

    # Raised when the pi CLI command exits with a non-zero status or times out.
    class PiExitError < RuntimeError; end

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

    # Returns the pi CLI version string
    def version
      cache_key = "cli/version"
      cached = @cache.read(cache_key)
      return cached if cached

      result = execute("--version").strip
      @cache.write(cache_key, result, expires_in: 60.seconds)
      result
    rescue StandardError => e
      Rails.logger.error("[CliHelper] version failed: #{e.message}")
      "unknown"
    end

    # Returns a hash of pi configuration parsed from `pi config` output.
    # Falls back to reading ~/.pi/agent/settings.json if the CLI command fails.
    # Caches with 30s TTL. Returns empty hash if both sources are unavailable.
    def config
      cache_key = "cli/config"
      cached = @cache.read(cache_key)
      return cached if cached

      result = parse_config_output(execute("config"))
      @cache.write(cache_key, result, expires_in: 30.seconds)
      result
    rescue StandardError => e
      Rails.logger.error("[CliHelper] config failed: #{e.message}")
      read_config_file
    end

    # Returns a hash of extension statistics: total, user_count, system_count, by_type
    def extension_stats
      ext_list = extensions
      {
        total: ext_list.size,
        user_count: ext_list.count { |e| e[:source] == "user" },
        system_count: ext_list.count { |e| e[:source] == "system" },
        by_type: ext_list.group_by { |e| e[:type] }.transform_values(&:size)
      }
    end

    # Returns true if the pi CLI is available, false otherwise.
    # Checks whether the configured path is an executable file.
    # Does NOT use the cache — always reflects current state.
    def cli_available?
      if @cli_path.start_with?("/")
        File.executable?(@cli_path)
      else
        _, _, status = Open3.capture3("which", @cli_path)
        status.success?
      end
    rescue StandardError
      false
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

    def parse_config_output(output)
      result = {}
      output.each_line do |line|
        line = line.strip
        next if line.empty?

        if line.include?(": ")
          key, value = line.split(": ", 2)
          result[key.strip] = value.strip
        elsif line.include?("=")
          key, value = line.split("=", 2)
          result[key.strip] = value.strip
        end
      end
      result
    end

    def read_config_file
      path = File.expand_path("~/.pi/agent/settings.json")
      JSON.parse(File.read(path))
    rescue StandardError => e
      Rails.logger.warn("[CliHelper] config file fallback failed: #{e.message}")
      {}
    end

    def execute(*args)
      cmd = [ @cli_path, *args ]
      Rails.logger.debug("[CliHelper] exec: #{cmd.join(" ")}")

      stdout, stderr, status = Timeout.timeout(TIMEOUT) do
        Open3.capture3(*cmd)
      end

      unless status.success?
        Rails.logger.warn("[CliHelper] command failed (exit=#{status.exitstatus}): #{cmd.join(" ")}")
        raise PiExitError, "pi CLI exited with status #{status.exitstatus}: #{stderr.strip}"
      end

      stdout
    rescue Timeout::Error
      Rails.logger.error("[CliHelper] timeout after #{TIMEOUT}s: #{cmd.join(" ")}")
      raise PiExitError, "pi CLI timed out after #{TIMEOUT}s"
    rescue Errno::ENOENT
      raise CliNotAvailableError, "pi CLI not found at '#{@cli_path}'. Is pi installed?"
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

        begin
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
        rescue StandardError => e
          Rails.logger.warn("[CliHelper] malformed pi list output: #{e.message}")
        end
      end

      extensions
    end
  end
end
