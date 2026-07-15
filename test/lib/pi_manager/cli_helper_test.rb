require "test_helper"
require "ostruct"
require "minitest/mock"

module PiManager
  class CliHelperTest < ActiveSupport::TestCase
    # ── Helper: temporarily replace Open3.capture3 ─────────────────

    private

    def stub_open3(stdout: "", stderr: "", success: true, exitstatus: 0)
      mock_status = OpenStruct.new(success?: success, exitstatus: exitstatus)
      original = Open3.method(:capture3)

      Open3.define_singleton_method(:capture3) do |*_args|
        [ stdout, stderr, mock_status ]
      end

      yield
    ensure
      Open3.define_singleton_method(:capture3, original) if original
    end

    def stub_open3_raise(exception = StandardError.new("something went wrong"))
      original = Open3.method(:capture3)

      Open3.define_singleton_method(:capture3) do |*_args|
        raise exception
      end

      yield
    ensure
      Open3.define_singleton_method(:capture3, original) if original
    end

    def stub_open3_and_capture_args
      captured = nil
      mock_status = OpenStruct.new(success?: true, exitstatus: 0)
      original = Open3.method(:capture3)

      Open3.define_singleton_method(:capture3) do |*args|
        captured = args
        [ "", "", mock_status ]
      end

      yield
      captured
    ensure
      Open3.define_singleton_method(:capture3, original) if original
    end

    public

    # ── Class structure ──────────────────────────────────────────────

    test "cli_helper is a class" do
      assert_kind_of Class, PiManager::CliHelper
    end

    test "cli_path defaults to bob_26" do
      helper = PiManager::CliHelper.new
      assert_equal "bob_26", helper.cli_path
    end

    test "cli_path can be set via constructor" do
      helper = PiManager::CliHelper.new(cli_path: "/custom/path")
      assert_equal "/custom/path", helper.cli_path
    end

    test "cli_path can be set via accessor" do
      helper = PiManager::CliHelper.new
      helper.cli_path = "/other/path"
      assert_equal "/other/path", helper.cli_path
    end

    test "execute returns a PiManager::CliHelper::Result" do
      helper = PiManager::CliHelper.new(cli_path: "/nonexistent/cli")

      result = helper.execute("executions")

      assert_kind_of PiManager::CliHelper::Result, result
      assert_respond_to result, :stdout
      assert_respond_to result, :stderr
      assert_respond_to result, :status
      assert_respond_to result, :success?
    end

    test "execute returns an error struct when CLI does not exist" do
      helper = PiManager::CliHelper.new(cli_path: "/nonexistent/cli/binary")

      result = helper.execute("executions")

      assert_not result.success?
      assert_equal 127, result.status
      assert_match(/CLI not found/, result.stderr)
    end

    # ── execute: happy path ─────────────────────────────────────────

    test "execute returns success on happy path" do
      helper = PiManager::CliHelper.new

      stub_open3(stdout: "stdout output", stderr: "stderr output", success: true, exitstatus: 0) do
        result = helper.execute("executions")

        assert result.success?
        assert_equal "stdout output", result.stdout
        assert_equal "stderr output", result.stderr
        assert_equal 0, result.status
      end
    end

    # ── execute: generic error path ─────────────────────────────────

    test "execute returns error on generic exception" do
      helper = PiManager::CliHelper.new

      stub_open3_raise(StandardError.new("something went wrong")) do
        result = helper.execute("executions")

        assert_not result.success?
        assert_equal 1, result.status
        assert_match(/Error executing CLI/, result.stderr)
      end
    end

    # ── execute: uses array form (no shell injection) ───────────────

    test "execute uses array form to avoid shell injection" do
      helper = PiManager::CliHelper.new(cli_path: "bob_26")

      captured_args = stub_open3_and_capture_args do
        helper.execute("executions", "safe_arg; rm -rf /")
      end

      assert_equal [ "bob_26", "executions", "safe_arg; rm -rf /" ], captured_args
    end

    # ── console: timeout ─────────────────────────────────────────

    test "execute returns timeout error when CLI hangs" do
      helper = PiManager::CliHelper.new

      stub_open3_raise(Timeout::Error.new("execution expired")) do
        result = helper.execute("executions")

        assert_not result.success?
        assert_equal 124, result.status
        assert_match(/timed out/, result.stderr)
      end
    end

    # ── executions ──────────────────────────────────────────────────

    test "executions parses mock output into hashes" do
      helper = PiManager::CliHelper.new
      # Real CLI output uses 2+ spaces as column separators
      mock_output = <<~OUTPUT
        ID     STATUS           COMMAND    PROJECT                ELAPSED    ACTIVE STEP
        --     ------           -------    -------                -------    -----------
        84     running          build      scc                    6m 42s     milestone orchestrator
        82     completed        chat       static                 12m 41s
      OUTPUT

      stub_open3(stdout: mock_output, success: true, exitstatus: 0) do
        results = helper.executions

        assert_equal 2, results.length
        assert_equal "84", results[0][:id]
        assert_equal "running", results[0][:status]
        assert_equal "build", results[0][:command]
        assert_equal "scc", results[0][:project]
        assert_equal "6m 42s", results[0][:elapsed_time]
        assert_equal "milestone orchestrator", results[0][:active_node]
        assert_equal "82", results[1][:id]
        assert_equal "completed", results[1][:status]
        assert_equal "chat", results[1][:command]
      end
    end

    test "executions returns empty array on failure" do
      helper = PiManager::CliHelper.new

      stub_open3(stderr: "error msg", success: false, exitstatus: 1) do
        assert_equal [], helper.executions
      end
    end

    # ── execution_status ────────────────────────────────────────────

    test "execution_status parses mock output into hash" do
      helper = PiManager::CliHelper.new
      mock_output = <<~OUTPUT
        ID: abc-123
        Status: running
        Command: deploy-prod
      OUTPUT

      stub_open3(stdout: mock_output, success: true, exitstatus: 0) do
        result = helper.execution_status("abc-123")

        assert_equal "abc-123", result[:id]
        assert_equal "running", result[:status]
        assert_equal "deploy-prod", result[:command]
      end
    end

    test "execution_status returns unknown on failure" do
      helper = PiManager::CliHelper.new

      stub_open3(stderr: "error", success: false, exitstatus: 1) do
        result = helper.execution_status("abc-123")

        assert_equal "abc-123", result[:id]
        assert_equal "unknown", result[:status]
        assert_equal "error", result[:error]
      end
    end

    # ── approve ─────────────────────────────────────────────────────

    test "approve returns Result with id and approved" do
      helper = PiManager::CliHelper.new

      stub_open3(stdout: "approved", success: true, exitstatus: 0) do
        result = helper.approve("abc-123")

        assert result.success?
        assert_equal "abc-123", result.id
        assert result.approved
      end
    end

    test "approve returns failed Result on failure" do
      helper = PiManager::CliHelper.new

      stub_open3(stderr: "error", success: false, exitstatus: 1) do
        result = helper.approve("abc-123")

        assert_not result.success?
        assert_equal "abc-123", result.id
        assert_not result.approved
      end
    end

    # ── reject ──────────────────────────────────────────────────────

    test "reject returns Result with id, rejected, and reason" do
      helper = PiManager::CliHelper.new

      stub_open3(stdout: "rejected", success: true, exitstatus: 0) do
        result = helper.reject("abc-123", "bad plan")

        assert result.success?
        assert_equal "abc-123", result.id
        assert result.rejected
        assert_equal "bad plan", result.reason
      end
    end

    test "reject returns failed Result on failure" do
      helper = PiManager::CliHelper.new

      stub_open3(stderr: "error", success: false, exitstatus: 1) do
        result = helper.reject("abc-123", "bad plan")

        assert_not result.success?
        assert_equal "abc-123", result.id
        assert_not result.rejected
        assert_equal "bad plan", result.reason
      end
    end

    test "reject raises ArgumentError for empty reason" do
      helper = PiManager::CliHelper.new

      error = assert_raises(ArgumentError) do
        helper.reject("abc-123", "")
      end
      assert_match(/cannot be blank/i, error.message)
    end

    test "reject raises ArgumentError for too-long reason" do
      helper = PiManager::CliHelper.new

      error = assert_raises(ArgumentError) do
        helper.reject("abc-123", "x" * 501)
      end
      assert_match(/too long/i, error.message)
    end

    # ── logs (returns Result, not raw string) ───────────────────────

    test "logs returns Result with stdout containing logs" do
      helper = PiManager::CliHelper.new

      stub_open3(stdout: "log output line 1", success: true, exitstatus: 0) do
        result = helper.logs("abc-123")

        assert result.success?
        assert_equal "log output line 1", result.stdout
      end
    end

    test "logs returns failed Result on error" do
      helper = PiManager::CliHelper.new

      stub_open3(stderr: "error", success: false, exitstatus: 1) do
        result = helper.logs("abc-123")

        assert_not result.success?
        assert_equal "", result.stdout
      end
    end

    # ── projects ────────────────────────────────────────────────────

    test "projects parses mock output into hashes" do
      helper = PiManager::CliHelper.new
      # Real CLI output uses 2+ spaces as column separators
      mock_output = <<~OUTPUT
        ID    NAME                     LANGUAGES              PATH
        --    ----                     ---------              ----
        1     my-project               -                      /some/path
        2     other                    -                      /other/path
      OUTPUT

      stub_open3(stdout: mock_output, success: true, exitstatus: 0) do
        results = helper.projects

        assert_equal 2, results.length
        assert_equal "1", results[0][:id]
        assert_equal "my-project", results[0][:name]
        assert_equal "/some/path", results[0][:path]
        assert_equal "other", results[1][:name]
      end
    end

    test "projects returns empty array on failure" do
      helper = PiManager::CliHelper.new

      stub_open3(stderr: "error", success: false, exitstatus: 1) do
        assert_equal [], helper.projects
      end
    end

    test "projects ignores lines with fewer than 4 fields" do
      helper = PiManager::CliHelper.new
      mock_output = <<~OUTPUT
        ID    NAME                     LANGUAGES              PATH
        --    ----                     ---------              ----
        1     my-project               -                      /some/path
      OUTPUT

      stub_open3(stdout: mock_output, success: true, exitstatus: 0) do
        results = helper.projects

        assert_equal 1, results.length
        assert_equal "my-project", results[0][:name]
      end
    end

    # ── cache: key names ───────────────────────────────────────────────

    test "executions uses cache key with cli_path discriminator" do
      mock_cache = Minitest::Mock.new
      mock_cache.expect(:read, nil) { |key| key == "cli/executions/bob_26" }
      mock_cache.expect(:write, true) { |key, _, **| key == "cli/executions/bob_26" }
      helper = PiManager::CliHelper.new(cache: mock_cache)

      stub_open3(stdout: "ID  STATUS  COMMAND  PROJECT  ELAPSED  ACTIVE", success: true, exitstatus: 0) do
        helper.executions
      end

      mock_cache.verify
      assert true
    end

    test "projects uses cache key with cli_path discriminator" do
      mock_cache = Minitest::Mock.new
      mock_cache.expect(:read, nil) { |key| key == "cli/projects/bob_26" }
      mock_cache.expect(:write, true) { |key, _, **| key == "cli/projects/bob_26" }
      helper = PiManager::CliHelper.new(cache: mock_cache)

      stub_open3(stdout: "ID  NAME  LANG  PATH", success: true, exitstatus: 0) do
        helper.projects
      end

      mock_cache.verify
      assert true
    end

    test "executions uses custom cli_path in cache key" do
      mock_cache = Minitest::Mock.new
      mock_cache.expect(:read, nil) { |key| key == "cli/executions//custom/cli" }
      mock_cache.expect(:write, true) { |key, _, **| key == "cli/executions//custom/cli" }
      helper = PiManager::CliHelper.new(cli_path: "/custom/cli", cache: mock_cache)

      stub_open3(stdout: "ID  STATUS  COMMAND  PROJECT  ELAPSED  ACTIVE", success: true, exitstatus: 0) do
        helper.executions
      end

      mock_cache.verify
      assert true
    end

    # ── cache: TTL values ─────────────────────────────────────────────

    test "executions cache TTL is 3 seconds" do
      mock_cache = Minitest::Mock.new
      mock_cache.expect(:read, nil) { |key| key == "cli/executions/bob_26" }
      mock_cache.expect(:write, true) { |_, _, **opts| opts[:expires_in] == 3.seconds }
      helper = PiManager::CliHelper.new(cache: mock_cache)

      stub_open3(stdout: "ID  STATUS  COMMAND  PROJECT  ELAPSED  ACTIVE", success: true, exitstatus: 0) do
        helper.executions
      end

      mock_cache.verify
      assert true
    end

    test "projects cache TTL is 10 seconds" do
      mock_cache = Minitest::Mock.new
      mock_cache.expect(:read, nil) { |key| key == "cli/projects/bob_26" }
      mock_cache.expect(:write, true) { |_, _, **opts| opts[:expires_in] == 10.seconds }
      helper = PiManager::CliHelper.new(cache: mock_cache)

      stub_open3(stdout: "ID  NAME  LANG  PATH", success: true, exitstatus: 0) do
        helper.projects
      end

      mock_cache.verify
      assert true
    end

    # ── cache: hit skips CLI call ─────────────────────────────────────

    test "cache hit for executions returns cached data without calling execute" do
      cached_data = [ { id: "99", status: "cached" } ]
      mock_cache = Minitest::Mock.new
      mock_cache.expect(:read, cached_data) { |key| key == "cli/executions/bob_26" }
      helper = PiManager::CliHelper.new(cache: mock_cache)

      result = helper.executions

      assert_equal cached_data, result
      mock_cache.verify
    end

    test "cache hit for projects returns cached data without calling execute" do
      cached_data = [ { id: "99", name: "cached-project" } ]
      mock_cache = Minitest::Mock.new
      mock_cache.expect(:read, cached_data) { |key| key == "cli/projects/bob_26" }
      helper = PiManager::CliHelper.new(cache: mock_cache)

      result = helper.projects

      assert_equal cached_data, result
      mock_cache.verify
    end

    # ── cache: accessor override ──────────────────────────────────────

    test "cache accessor can be overridden after construction" do
      helper = PiManager::CliHelper.new
      mock_cache = Minitest::Mock.new
      mock_cache.expect(:read, nil) { |key| key == "cli/executions/bob_26" }
      mock_cache.expect(:write, true) { |key, _, **| key == "cli/executions/bob_26" }

      helper.cache = mock_cache
      stub_open3(stdout: "ID  STATUS  COMMAND  PROJECT  ELAPSED  ACTIVE", success: true, exitstatus: 0) do
        helper.executions
      end

      mock_cache.verify
      assert true
    end

    # ── cancel ────────────────────────────────────────────────────────

    test "cancel returns execute result" do
      helper = PiManager::CliHelper.new

      stub_open3(stdout: "cancelled", success: true, exitstatus: 0) do
        result = helper.cancel("abc-123")

        assert result.success?
        assert_equal "cancelled", result.stdout
      end
    end

    test "cancel returns failed Result on error" do
      helper = PiManager::CliHelper.new

      stub_open3(stderr: "error", success: false, exitstatus: 1) do
        result = helper.cancel("abc-123")

        assert_not result.success?
      end
    end

    # ── launch ────────────────────────────────────────────────────────

    test "launch returns execute result with command and prompt" do
      helper = PiManager::CliHelper.new

      stub_open3(stdout: "launched", success: true, exitstatus: 0) do
        result = helper.launch(command: "build", prompt: "deploy to prod")

        assert result.success?
        assert_equal "launched", result.stdout
      end
    end

    test "launch returns execute result without optional prompt" do
      helper = PiManager::CliHelper.new

      stub_open3(stdout: "launched", success: true, exitstatus: 0) do
        result = helper.launch(command: "build", prompt: nil)

        assert result.success?
      end
    end

    test "launch includes --directory when provided" do
      helper = PiManager::CliHelper.new

      captured_args = stub_open3_and_capture_args do
        helper.launch(command: "build", prompt: "test", directory: "/tmp/work")
      end

      assert_equal "bob_26", captured_args[0]
      assert_equal "run", captured_args[1]
      assert_equal "build", captured_args[2]
      assert_equal "--prompt", captured_args[3]
      assert_equal "test", captured_args[4]
      assert_equal "--directory", captured_args[5]
      assert_equal "/tmp/work", captured_args[6]
    end

    test "launch fails when CLI fails" do
      helper = PiManager::CliHelper.new

      stub_open3(stderr: "error", success: false, exitstatus: 1) do
        result = helper.launch(command: "build", prompt: "test")

        assert_not result.success?
      end
    end
  end
end
