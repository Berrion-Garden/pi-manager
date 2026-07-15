require "test_helper"

class ExecutionsControllerTest < ActionDispatch::IntegrationTest
  # ── Test data factories ──────────────────────────────────────────

  def mock_executions_data
    [
      { id: "exec-1", status: "completed", command: "deploy app" },
      { id: "exec-2", status: "running",   command: "build image" }
    ]
  end

  def mock_execution_status_data
    {
      id: "exec-1",
      status: "running",
      command: "deploy app",
      project: "web-app",
      timestamp: "2024-06-15 10:30:00",
      graph_name: "main",
      working_directory: "/home/pi/web-app",
      active_node: "build",
      error: nil
    }
  end

  def mock_logs_result
    PiManager::CliHelper::Result.new(
      stdout: "[INFO] Starting deployment\n[INFO] Build complete\n[INFO] Deploy succeeded",
      stderr: "",
      status: 0,
      success?: true
    )
  end

  def mock_approve_result(success:, stderr: nil)
    PiManager::CliHelper::Result.new(
      success?: success,
      stderr: stderr,
      stdout: success ? "Approved" : "",
      status: success ? 0 : 1
    )
  end

  def mock_reject_result(success:, stderr: nil)
    PiManager::CliHelper::Result.new(
      success?: success,
      stderr: stderr,
      stdout: success ? "Rejected" : "",
      status: success ? 0 : 1
    )
  end

  # Stub PiManager::CliHelper.new to return a mock object.
  # Yields the mock to the block so callers can configure it.
  def with_mocked_cli
    mock = Object.new
    original_new = PiManager::CliHelper.method(:new)
    PiManager::CliHelper.define_singleton_method(:new) { |**kwargs| mock }

    yield mock
  ensure
    PiManager::CliHelper.define_singleton_method(:new, &original_new)
  end

  # ── index ────────────────────────────────────────────────────────

  test "index renders HTML with executions and stats" do
    with_mocked_cli do |cli|
      data = mock_executions_data
      cli.define_singleton_method(:executions) { data }

      get executions_path
    end

    assert_response :success
    assert_includes response.body, "exec-1"
    assert_includes response.body, "exec-2"
    assert_includes response.body, "Completed"
    assert_includes response.body, "Running"
    assert_includes response.body, "deploy app"
    assert_includes response.body, "build image"
    assert_includes response.body, "Total"
  end

  # ── list ─────────────────────────────────────────────────────────

  test "list returns JSON array of executions" do
    with_mocked_cli do |cli|
      data = mock_executions_data
      cli.define_singleton_method(:executions) { data }

      get list_executions_path
    end

    assert_response :success
    body = response.parsed_body
    assert_kind_of Array, body
    assert_equal 2, body.size
    assert_equal "exec-1", body[0]["id"]
    assert_equal "running", body[1]["status"]
  end

  # ── show ─────────────────────────────────────────────────────────

  test "show renders HTML with execution details" do
    with_mocked_cli do |cli|
      data = mock_execution_status_data
      cli.define_singleton_method(:execution_status) { |id| data }

      get execution_path("exec-1")
    end

    assert_response :success
    assert_includes response.body, "exec-1"
    assert_includes response.body, "Running"
    assert_includes response.body, "deploy app"
    assert_includes response.body, "web-app"
    assert_includes response.body, "main"
    assert_includes response.body, "/home/pi/web-app"
    assert_includes response.body, "build"
  end

  # ── status ───────────────────────────────────────────────────────

  test "status returns JSON with execution details" do
    with_mocked_cli do |cli|
      data = mock_execution_status_data
      cli.define_singleton_method(:execution_status) { |id| data }

      get status_execution_path("exec-1")
    end

    assert_response :success
    body = response.parsed_body
    assert_equal "exec-1", body["id"]
    assert_equal "running", body["status"]
    assert_equal "deploy app", body["command"]
    assert_equal "web-app", body["project"]
  end

  # ── logs ─────────────────────────────────────────────────────────

  test "logs renders HTML with stdout content" do
    with_mocked_cli do |cli|
      result = mock_logs_result
      cli.define_singleton_method(:logs) { |id| result }

      get logs_execution_path("exec-1")
    end

    assert_response :success
    assert_includes response.body, "[INFO] Starting deployment"
    assert_includes response.body, "[INFO] Build complete"
    assert_includes response.body, "[INFO] Deploy succeeded"
  end

  # ── approve (success) ────────────────────────────────────────────

  test "approve returns success JSON when approval succeeds" do
    with_mocked_cli do |cli|
      result = mock_approve_result(success: true)
      cli.define_singleton_method(:approve) { |id| result }

      post approve_execution_path("exec-1")
    end

    assert_response :success
    body = response.parsed_body
    assert_equal true, body["success"]
  end

  # ── approve (failure) ────────────────────────────────────────────

  test "approve returns error JSON when approval fails" do
    with_mocked_cli do |cli|
      result = mock_approve_result(success: false, stderr: "Cannot approve: execution is already completed")
      cli.define_singleton_method(:approve) { |id| result }

      post approve_execution_path("exec-1")
    end

    assert_response :bad_gateway
    body = response.parsed_body
    assert_includes body["error"], "Cannot approve"
  end

  # ── reject (success) ─────────────────────────────────────────────

  test "reject returns success JSON when rejection succeeds" do
    with_mocked_cli do |cli|
      result = mock_reject_result(success: true)
      cli.define_singleton_method(:reject) { |id, reason| result }

      post reject_execution_path("exec-1"), params: { reason: "too risky" }
    end

    assert_response :success
    body = response.parsed_body
    assert_equal true, body["success"]
  end

  # ── reject (blank reason) ────────────────────────────────────────

  test "reject returns 422 when reason is blank" do
    with_mocked_cli do |cli|
      cli.define_singleton_method(:reject) do |_id, _reason|
        raise ArgumentError, "Reason cannot be blank"
      end

      post reject_execution_path("exec-1"), params: { reason: "" }
    end

    assert_response :unprocessable_entity
    body = response.parsed_body
    assert_includes body["error"], "Reason cannot be blank"
  end

  # ── reject (too-long reason) ─────────────────────────────────────

  test "reject returns 422 when reason is too long" do
    with_mocked_cli do |cli|
      cli.define_singleton_method(:reject) do |_id, _reason|
        raise ArgumentError, "Reason too long (max 500 characters)"
      end

      post reject_execution_path("exec-1"), params: { reason: "a" * 501 }
    end

    assert_response :unprocessable_entity
    body = response.parsed_body
    assert_includes body["error"], "Reason too long"
  end

  # ── cancel (success) ─────────────────────────────────────────────

  test "cancel returns success JSON when cancellation succeeds" do
    with_mocked_cli do |cli|
      result = mock_approve_result(success: true)
      cli.define_singleton_method(:cancel) { |id| result }
      post cancel_execution_path("exec-1")
    end
    assert_response :success
    body = response.parsed_body
    assert_equal true, body["success"]
  end

  # ── cancel (failure) ─────────────────────────────────────────────

  test "cancel returns error JSON when cancellation fails" do
    with_mocked_cli do |cli|
      result = mock_approve_result(success: false, stderr: "Cannot cancel: execution already completed")
      cli.define_singleton_method(:cancel) { |id| result }
      post cancel_execution_path("exec-1")
    end
    assert_response :bad_gateway
    body = response.parsed_body
    assert_includes body["error"], "Cannot cancel"
  end

  # ── launch (success) ─────────────────────────────────────────────

  test "launch returns success JSON with execution ID" do
    with_mocked_cli do |cli|
      result = PiManager::CliHelper::Result.new(
        success?: true, stdout: "exec-42", stderr: "", status: 0
      )
      cli.define_singleton_method(:launch) { |command:, prompt:, directory: nil| result }
      post launch_executions_path, params: { command: "test", prompt: "run tests" }
    end
    assert_response :created
    body = response.parsed_body
    assert_equal "exec-42", body["id"]
  end

  # ── launch (failure) ─────────────────────────────────────────────

  test "launch returns error JSON when launch fails" do
    with_mocked_cli do |cli|
      result = PiManager::CliHelper::Result.new(
        success?: false, stdout: "", stderr: "Command not found", status: 1
      )
      cli.define_singleton_method(:launch) { |command:, prompt:, directory: nil| result }
      post launch_executions_path, params: { command: "badcommand", prompt: "test" }
    end
    assert_response :bad_gateway
    body = response.parsed_body
    assert_includes body["error"], "Command not found"
  end

  # ── show (CLI error) ─────────────────────────────────────────────

  test "show redirects when CLI is unreachable" do
    with_mocked_cli do |cli|
      cli.define_singleton_method(:execution_status) { |id| raise Errno::ENOENT, "No such file or directory" }
      get execution_path("exec-1")
    end
    assert_redirected_to executions_path
  end

  # ── status (CLI error) ───────────────────────────────────────────

  test "status returns 503 JSON when CLI is unreachable" do
    with_mocked_cli do |cli|
      cli.define_singleton_method(:execution_status) { |id| raise Errno::ENOENT, "No such file or directory" }
      get status_execution_path("exec-1")
    end
    assert_response :service_unavailable
    body = response.parsed_body
    assert_includes body["error"], "unreachable"
  end

  # ── logs (CLI error) ─────────────────────────────────────────────

  test "logs redirects when CLI is unreachable" do
    with_mocked_cli do |cli|
      cli.define_singleton_method(:logs) { |id| raise Errno::ENOENT, "No such file or directory" }
      get logs_execution_path("exec-1")
    end
    assert_redirected_to executions_path
  end

  # ── Turbo Stream ────────────────────────────────────────────────

  test "index handles Turbo Frame header without error" do
    with_mocked_cli do |cli|
      data = mock_executions_data
      cli.define_singleton_method(:executions) { data }
      cli.define_singleton_method(:projects) { [] }
      get executions_path, headers: { "HTTP_TURBO_FRAME" => "execution_list" }
    end
    assert_response :success
    assert_includes response.body, "exec-1"
    assert_includes response.body, "Completed"
  end
end
