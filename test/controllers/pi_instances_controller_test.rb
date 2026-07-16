require "test_helper"

class PiInstancesControllerTest < ActionDispatch::IntegrationTest
  # ── Test data ────────────────────────────────────────────────────

  def mock_projects
    [
      { name: "web-app", path: "/home/pi/web-app", execution_count: "42", latest_status: "completed" },
      { name: "api-gateway", path: "/home/pi/api-gateway", execution_count: "17", latest_status: "running" },
      { name: "worker-queue", path: "/home/pi/worker-queue", execution_count: "8", latest_status: "failed" }
    ]
  end

  # Stub PiManager::CliHelper.new to return a mock object.
  # Yields the mock to the block so callers can configure it further.
  def with_mocked_cli
    mock = Object.new
    original_new = PiManager::CliHelper.method(:new)
    PiManager::CliHelper.define_singleton_method(:new) { |**kwargs| mock }

    yield mock
  ensure
    PiManager::CliHelper.define_singleton_method(:new, &original_new)
  end

  # ── index ────────────────────────────────────────────────────────

  test "index renders HTML with projects" do
    with_mocked_cli do |cli|
      data = mock_projects
      cli.define_singleton_method(:projects) { data }

      get pi_instances_path
    end

    assert_response :success
    assert_includes response.body, "web-app"
    assert_includes response.body, "api-gateway"
    assert_includes response.body, "worker-queue"
    assert_includes response.body, "/home/pi/web-app"
    assert_includes response.body, "42"
    assert_includes response.body, "17"
    assert_includes response.body, "8"
  end

  # ── show (found) ─────────────────────────────────────────────────

  test "show renders HTML for existing project" do
    with_mocked_cli do |cli|
      data = mock_projects
      cli.define_singleton_method(:projects) { data }
      cli.define_singleton_method(:executions) { [] }
      cli.define_singleton_method(:project_executions) do |name|
        { all: [], active: [] }
      end

      get pi_instance_path("web-app")
    end

    assert_response :success
    assert_includes response.body, "web-app"
    assert_includes response.body, "/home/pi/web-app"
    assert_includes response.body, "42"
    assert_includes response.body, "Completed"
  end

  # ── show (not found) ─────────────────────────────────────────────

  test "show returns 404 for nonexistent project" do
    with_mocked_cli do |cli|
      data = mock_projects
      cli.define_singleton_method(:projects) { data }

      get pi_instance_path("nonexistent-project")
    end

    assert_response :not_found
  end
end
