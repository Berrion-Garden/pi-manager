# frozen_string_literal: true

require "test_helper"
require "ostruct"

module PiManager
  class CliHelperTest < ActiveSupport::TestCase
    parallelize(workers: 1)

    setup do
      @cache = ActiveSupport::Cache::NullStore.new
    end

    test "lists extensions from pi list output" do
      sample_output = <<~OUTPUT
        User packages:
          npm:@tintinweb/pi-subagents
            /home/user/.pi/agent/npm/node_modules/@tintinweb/pi-subagents
          npm:cc-safety-net
            /home/user/.pi/agent/npm/node_modules/cc-safety-net
        System packages:
          npm:pi-core
            /usr/lib/pi/node_modules/pi-core
      OUTPUT

      ok = OpenStruct.new(success?: true, exitstatus: 0)
      Open3.stub(:capture3, [ sample_output, "", ok ]) do
        helper = CliHelper.new(cache: @cache)
        result = helper.extensions

        assert_equal 3, result.length
        assert_equal "npm:@tintinweb/pi-subagents", result[0][:name]
        assert_equal "npm", result[0][:type]
        assert_equal "user", result[0][:source]
        assert result[0][:path].start_with?("/home/user")
        assert_equal "npm:pi-core", result[2][:name]
        assert_equal "system", result[2][:source]
      end
    end

    test "returns empty array on cli error" do
      fail = OpenStruct.new(success?: false, exitstatus: 1)
      Open3.stub(:capture3, [ "", "command not found", fail ]) do
        assert_equal [], CliHelper.new(cache: @cache).extensions
      end
    end

    test "returns empty array on timeout" do
      Timeout.stub(:timeout, ->(*) { raise Timeout::Error }) do
        assert_equal [], CliHelper.new(cache: @cache).extensions
      end
    end

    test "install calls pi install" do
      ok = OpenStruct.new(success?: true, exitstatus: 0)
      Open3.stub(:capture3, [ "Installing...\nDone!\n", "", ok ]) do
        result = CliHelper.new(cache: @cache).install("npm:test")
        assert_includes result, "Done!"
      end
    end

    test "remove calls pi remove" do
      ok = OpenStruct.new(success?: true, exitstatus: 0)
      Open3.stub(:capture3, [ "Removed\n", "", ok ]) do
        result = CliHelper.new(cache: @cache).remove("npm:test")
        assert_includes result, "Removed"
      end
    end

    test "update calls pi update" do
      ok = OpenStruct.new(success?: true, exitstatus: 0)
      Open3.stub(:capture3, [ "Updated\n", "", ok ]) do
        result = CliHelper.new(cache: @cache).update
        assert_includes result, "Updated"
      end
    end

    test "update with target calls pi update target" do
      ok = OpenStruct.new(success?: true, exitstatus: 0)
      Open3.stub(:capture3, [ "Updated npm:test\n", "", ok ]) do
        result = CliHelper.new(cache: @cache).update("npm:test")
        assert_includes result, "Updated"
      end
    end

    test "version returns version string" do
      ok = OpenStruct.new(success?: true, exitstatus: 0)
      Open3.stub(:capture3, [ "pi version 2.1.0\n", "", ok ]) do
        result = PiManager::CliHelper.new(cache: @cache).version
        assert_equal "pi version 2.1.0", result
      end
    end

    test "version returns unknown on failure" do
      fail = OpenStruct.new(success?: false, exitstatus: 1)
      Open3.stub(:capture3, [ "", "command not found", fail ]) do
        assert_equal "unknown", PiManager::CliHelper.new(cache: @cache).version
      end
    end

    test "extension_stats returns correct counts" do
      sample = <<~OUTPUT
        User packages:
          npm:test-pkg
            /path
          npm:core
            /path
        System packages:
          npm:system-lib
            /usr/lib
      OUTPUT
      ok = OpenStruct.new(success?: true, exitstatus: 0)
      Open3.stub(:capture3, [ sample, "", ok ]) do
        stats = PiManager::CliHelper.new(cache: @cache).extension_stats
        assert_equal 3, stats[:total]
        assert_equal 2, stats[:user_count]
        assert_equal 1, stats[:system_count]
        assert_equal 3, stats[:by_type]["npm"]
      end
    end

    test "extension_stats returns zeros for empty list" do
      ok = OpenStruct.new(success?: true, exitstatus: 0)
      Open3.stub(:capture3, [ "", "", ok ]) do
        stats = PiManager::CliHelper.new(cache: @cache).extension_stats
        assert_equal 0, stats[:total]
        assert_equal 0, stats[:user_count]
        assert_equal 0, stats[:system_count]
        assert_equal({}, stats[:by_type])
      end
    end

    test "config parses pi config output" do
      sample_output = <<~OUTPUT
        provider: openai
        model: gpt-4
        temperature: 0.7
      OUTPUT

      ok = OpenStruct.new(success?: true, exitstatus: 0)
      Open3.stub(:capture3, [ sample_output, "", ok ]) do
        result = CliHelper.new(cache: @cache).config
        assert_equal "openai", result["provider"]
        assert_equal "gpt-4", result["model"]
        assert_equal "0.7", result["temperature"]
      end
    end

    test "config falls back to settings file when cli fails" do
      fail = OpenStruct.new(success?: false, exitstatus: 1)
      json_content = '{"provider":"anthropic","model":"claude-3"}'

      Open3.stub(:capture3, [ "", "command not found", fail ]) do
        File.stub(:read, json_content) do
          result = CliHelper.new(cache: @cache).config
          assert_equal "anthropic", result["provider"]
          assert_equal "claude-3", result["model"]
        end
      end
    end

    test "config returns empty hash when cli and file are unavailable" do
      fail = OpenStruct.new(success?: false, exitstatus: 1)

      Open3.stub(:capture3, [ "", "command not found", fail ]) do
        File.stub(:read, ->(*) { raise Errno::ENOENT }) do
          result = CliHelper.new(cache: @cache).config
          assert_equal({}, result)
        end
      end
    end

    test "cli_available? returns true when pi is on PATH" do
      ok = OpenStruct.new(success?: true, exitstatus: 0)
      Open3.stub(:capture3, [ "/usr/bin/pi", "", ok ]) do
        assert PiManager::CliHelper.new(cache: @cache).cli_available?
      end
    end

    test "cli_available? returns false when pi is not on PATH" do
      fail = OpenStruct.new(success?: false, exitstatus: 1)
      Open3.stub(:capture3, [ "", "pi not found", fail ]) do
        refute PiManager::CliHelper.new(cache: @cache).cli_available?
      end
    end

    test "cli_available? returns true when absolute path is executable" do
      File.stub(:executable?, true) do
        helper = PiManager::CliHelper.new(cli_path: "/usr/local/bin/pi", cache: @cache)
        assert helper.cli_available?
      end
    end

    test "cli_available? returns false when absolute path is not executable" do
      File.stub(:executable?, false) do
        helper = PiManager::CliHelper.new(cli_path: "/usr/local/bin/pi", cache: @cache)
        refute helper.cli_available?
      end
    end

    test "handles malformed pi list output gracefully" do
      sample = "User packages:\n  valid-pkg\n    /path\n  \n  \nBAD LINE WITH NO STRUCTURE\n    orphaned path\n"
      ok = OpenStruct.new(success?: true, exitstatus: 0)
      # Should not crash, should return partial results for valid entries
      Open3.stub(:capture3, [ sample, "", ok ]) do
        result = PiManager::CliHelper.new(cache: @cache).extensions
        assert result.is_a?(Array)
        assert result.any? { |e| e[:name] == "valid-pkg" }
      end
    end

    test "caches extension list" do
      cache = ActiveSupport::Cache::MemoryStore.new
      output = "User packages:\n  npm:test\n    /path\n"
      call_count = 0
      ok = OpenStruct.new(success?: true, exitstatus: 0)

      Open3.stub(:capture3, ->(*) { call_count += 1; [ output, "", ok ] }) do
        helper = CliHelper.new(cache: cache)
        helper.extensions
        helper.extensions
        assert_equal 1, call_count
      end
    end
  end
end
