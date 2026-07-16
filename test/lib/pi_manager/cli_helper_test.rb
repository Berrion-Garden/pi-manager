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
