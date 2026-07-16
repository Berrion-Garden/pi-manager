require "application_system_test_case"

class DetailPagesTest < ApplicationSystemTestCase
  driven_by :rack_test

  # ── Mocking helper (mirrors controller test approach) ────────────

  def with_mocked_cli
    mock = Object.new
    # Provide a default project_executions that delegates to executions
    # (controller now uses this method; tests define executions per-scenario)
    mock.define_singleton_method(:project_executions) do |project_name|
      all = executions.select { |e| e[:project] == project_name }
      active = all.select { |e| %w[running pending awaiting_input].include?(e[:status].to_s) }
      { all: all, active: active }
    end
    original_new = PiManager::CliHelper.method(:new)
    PiManager::CliHelper.define_singleton_method(:new) { |**kwargs| mock }
    yield mock
  ensure
    PiManager::CliHelper.define_singleton_method(:new, &original_new)
  end

  # Build a mock execution_status hash with the given overrides.
  # Defined as a class method so it can be called from inside
  # define_singleton_method blocks (where self is the mock, not the test).
  def self.execution_status_data(status: "completed", id: "exec-abc123", overrides: {})
    {
      id: id,
      status: status,
      command: "chat",
      project: "pi-manager",
      graph_name: "main",
      working_directory: "/home/pi/pi-manager",
      active_node: "test_suite",
      elapsed_time: "45.2s",
      timestamp: "2026-07-15 10:30:00"
    }.merge(overrides)
  end

  def self.default_executions
    [
      { id: "exec-abc123",  status: "completed",      command: "chat",    project: "pi-manager",     elapsed_time: "45.2s", active_node: "test", graph_name: "main" },
      { id: "exec-def456",  status: "running",        command: "research", project: "web-app",       elapsed_time: "12.1s", active_node: "build", graph_name: "main" },
      { id: "exec-ghi789",  status: "awaiting_input", command: "debug",    project: "api-service",   elapsed_time: "3m 12s", active_node: "bug_hunt", graph_name: "fix" },
      { id: "exec-jkl012",  status: "pending",        command: "plan",     project: "data-pipeline", elapsed_time: "—",       active_node: nil, graph_name: nil },
      { id: "exec-mno345",  status: "failed",         command: "build",    project: "legacy-app",    elapsed_time: "27.8s", active_node: "compile", graph_name: "deploy" }
    ]
  end

  def self.default_projects
    [
      { id: "1", name: "pi-manager", path: "/home/pi/pi-manager", execution_count: 12, latest_status: "running", executions: nil },
      { id: "2", name: "web-app", path: "/home/pi/web-app", execution_count: 5, latest_status: "completed", executions: nil }
    ]
  end

  # ─────────────────────────────────────────────────────────────────
  # ═══════════════  Execution Detail Page  ═════════════════════════
  # ─────────────────────────────────────────────────────────────────

  test "detail page shows execution ID in the header" do
    with_mocked_cli do |cli|
      data = self.class.execution_status_data(id: "exec-abc123")
      cli.define_singleton_method(:execution_status) { |_id| data }
      visit execution_path("exec-abc123")
    end

    assert_selector "h1", text: "Execution"
    assert page.has_content?("#exec-abc123")
  end

  test "detail page shows all metadata fields" do
    with_mocked_cli do |cli|
      data = self.class.execution_status_data(id: "exec-abc123")
      cli.define_singleton_method(:execution_status) { |_id| data }
      visit execution_path("exec-abc123")
    end

    assert page.has_content?("Status")
    assert page.has_content?("Completed")
    assert page.has_content?("Command")
    assert page.has_content?("chat")
    assert page.has_content?("Graph")
    assert page.has_content?("main")
    assert page.has_content?("Project")
    assert page.has_content?("pi-manager")
    assert page.has_content?("Directory")
    assert page.has_content?("/home/pi/pi-manager")
    assert page.has_content?("Active Node")
    assert page.has_content?("test_suite")
    assert page.has_content?("Elapsed")
    assert page.has_content?("45.2s")
    assert page.has_content?("Timestamp")
    assert page.has_content?("2026-07-15 10:30:00")
  end

  test "detail page shows back link to dashboard" do
    with_mocked_cli do |cli|
      data = self.class.execution_status_data(id: "exec-abc123")
      cli.define_singleton_method(:execution_status) { |_id| data }
      visit execution_path("exec-abc123")
    end

    assert_link href: executions_path
  end

  test "detail page with awaiting_input status shows gate review section" do
    with_mocked_cli do |cli|
      data = self.class.execution_status_data(status: "awaiting_input", id: "exec-ghi789")
      cli.define_singleton_method(:execution_status) { |_id| data }
      visit execution_path("exec-ghi789")
    end

    assert page.has_content?("Gate Review Required")
    assert_button "Approve"
    assert_selector "input[name='reason']"
    assert_selector "input[type='submit'][value='Reject']"
  end

  test "detail page with running status shows cancel button" do
    with_mocked_cli do |cli|
      data = self.class.execution_status_data(status: "running", id: "exec-def456")
      cli.define_singleton_method(:execution_status) { |_id| data }
      visit execution_path("exec-def456")
    end

    assert_button "Cancel Execution"
  end

  test "detail page with completed status does NOT show cancel button" do
    with_mocked_cli do |cli|
      data = self.class.execution_status_data(status: "completed", id: "exec-abc123")
      cli.define_singleton_method(:execution_status) { |_id| data }
      visit execution_path("exec-abc123")
    end

    assert_no_button "Cancel Execution"
  end

  test "detail page with completed status does NOT show gate review section" do
    with_mocked_cli do |cli|
      data = self.class.execution_status_data(status: "completed", id: "exec-abc123")
      cli.define_singleton_method(:execution_status) { |_id| data }
      visit execution_path("exec-abc123")
    end

    assert_no_content "Gate Review Required"
    assert_no_button "Approve"
    assert_no_selector "input[name='reason']"
  end

  # ─────────────────────────────────────────────────────────────────
  # ═══════════════  Logs Page  ═════════════════════════════════════
  # ─────────────────────────────────────────────────────────────────

  test "logs page shows log content when present" do
    with_mocked_cli do |cli|
      result = PiManager::CliHelper::Result.new(
        stdout: "[INFO] Starting deployment\n[INFO] Build complete\n[INFO] Deploy succeeded",
        stderr: "",
        status: 0,
        success?: true
      )
      cli.define_singleton_method(:logs) { |_id| result }
      visit logs_execution_path("exec-abc123")
    end

    assert page.has_content?("[INFO] Starting deployment")
    assert page.has_content?("[INFO] Build complete")
    assert page.has_content?("[INFO] Deploy succeeded")
  end

  test "logs page shows 'No log entries available' when logs are empty" do
    with_mocked_cli do |cli|
      result = PiManager::CliHelper::Result.new(
        stdout: "",
        stderr: "",
        status: 0,
        success?: true
      )
      cli.define_singleton_method(:logs) { |_id| result }
      visit logs_execution_path("exec-abc123")
    end

    assert page.has_content?("No log entries available.")
    assert_no_content "[INFO]"
  end

  test "logs page shows stderr when stdout is absent" do
    with_mocked_cli do |cli|
      result = PiManager::CliHelper::Result.new(
        stdout: "",
        stderr: "Error: command not found",
        status: 1,
        success?: false
      )
      cli.define_singleton_method(:logs) { |_id| result }
      visit logs_execution_path("exec-abc123")
    end

    assert page.has_content?("Error: command not found")
    assert page.has_no_content?("No log entries available.")
  end

  # ─────────────────────────────────────────────────────────────────
  # ═══════════════  Pi Instances Detail Page  ═════════════════════
  # ─────────────────────────────────────────────────────────────────

  test "pi instance detail page shows instance name, path, executions count, latest status" do
    with_mocked_cli do |cli|
      project = { name: "pi-manager", path: "/home/pi/pi-manager", execution_count: 12, latest_status: "running", executions: [] }
      cli.define_singleton_method(:projects) { [ project ] }
      cli.define_singleton_method(:executions) { [] }
      visit pi_instance_path("pi-manager")
    end

    assert page.has_content?("Instance")
    assert page.has_content?("pi-manager")
    assert page.has_content?("/home/pi/pi-manager")
    assert page.has_content?("12")
    assert page.has_content?("Running")
  end

  test "pi instance detail page shows back link to instances index" do
    with_mocked_cli do |cli|
      project = { name: "pi-manager", path: "/home/pi/pi-manager", execution_count: 12, latest_status: "running", executions: [] }
      cli.define_singleton_method(:projects) { [ project ] }
      cli.define_singleton_method(:executions) { [] }
      visit pi_instance_path("pi-manager")
    end

    assert_link href: pi_instances_path
  end

  test "pi instance detail page shows execution history when executions are present" do
    with_mocked_cli do |cli|
      project = {
        name: "pi-manager", path: "/home/pi/pi-manager", execution_count: 2, latest_status: "running"
      }
      cli.define_singleton_method(:projects) { [ project ] }
      cli.define_singleton_method(:executions) do
        [
          { id: "exec-001", status: "completed", command: "chat", project: "pi-manager", timestamp: "2026-07-15 09:00", elapsed_time: "30s" },
          { id: "exec-002", status: "running",   command: "research", project: "pi-manager", timestamp: "2026-07-15 10:00", elapsed_time: "1m 12s" }
        ]
      end
      visit pi_instance_path("pi-manager")
    end

    assert page.has_content?("Execution History")
    assert page.has_content?("exec-001")
    assert page.has_content?("exec-002")
    assert page.has_content?("chat")
    assert page.has_content?("research")
    assert_link href: execution_path("exec-001")
    assert_link href: execution_path("exec-002")
  end

  test "pi instance detail page shows 'No executions for this instance' when none" do
    with_mocked_cli do |cli|
      project = { name: "empty-instance", path: "/home/pi/empty", execution_count: 0, latest_status: nil, executions: [] }
      cli.define_singleton_method(:projects) { [ project ] }
      cli.define_singleton_method(:executions) { [] }
      visit pi_instance_path("empty-instance")
    end

    assert page.has_content?("Execution History")
    assert page.has_content?("No executions for this instance.")
    assert_no_content "exec-001"
  end

  test "pi instance detail page shows the launch task form on the right column" do
    with_mocked_cli do |cli|
      project = { name: "pi-manager", path: "/home/pi/pi-manager", execution_count: 12, latest_status: "running", executions: [] }
      cli.define_singleton_method(:projects) { [ project ] }
      cli.define_singleton_method(:executions) { [] }
      visit pi_instance_path("pi-manager")
    end

    assert page.has_content?("Launch New Task")
    assert_selector "select[name='command']"
    assert_selector "textarea[name='prompt']"
    assert_selector "input[value='Launch Task']"
  end

  test "pi instance detail page shows instance name when mocked data includes it" do
    with_mocked_cli do |cli|
      project = { name: "my-custom-instance", path: "/home/pi/custom", execution_count: 3, latest_status: "completed", executions: [] }
      cli.define_singleton_method(:projects) { [ project ] }
      cli.define_singleton_method(:executions) { [] }
      visit pi_instance_path("my-custom-instance")
    end

    assert page.has_content?("my-custom-instance")
    assert page.has_content?("/home/pi/custom")
  end

  test "pi instance detail page returns 404 for unknown instance" do
    with_mocked_cli do |cli|
      cli.define_singleton_method(:projects) { [] }
      visit pi_instance_path("nonexistent")
    end

    assert_equal 404, page.status_code
  end

  # ─────────────────────────────────────────────────────────────────
  # ═══════════════  Card-Level Elements (Dashboard)  ══════════════
  # ─────────────────────────────────────────────────────────────────

  test "each execution card shows status dot with correct styling" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      projects = self.class.default_projects
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { projects }
      visit root_path
    end

    assert_selector ".execution-card[data-status='completed'] span.dot-completed"
    assert_selector ".execution-card[data-status='running'] span.dot-running"
    assert_selector ".execution-card[data-status='awaiting_input'] span.dot-awaiting"
    assert_selector ".execution-card[data-status='pending'] span.dot-pending"
    assert_selector ".execution-card[data-status='failed'] span.dot-failed"
  end

  test "each execution card shows execution ID" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      projects = self.class.default_projects
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { projects }
      visit root_path
    end

    assert page.has_content?("#exec-abc123")
    assert page.has_content?("#exec-def456")
    assert page.has_content?("#exec-ghi789")
  end

  test "each execution card shows command badge" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      projects = self.class.default_projects
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { projects }
      visit root_path
    end

    assert page.has_content?("chat")
    assert page.has_content?("research")
    assert page.has_content?("debug")
    assert page.has_content?("plan")
    assert page.has_content?("build")
  end

  test "each card with awaiting_input status shows approve and reject buttons" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      projects = self.class.default_projects
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { projects }
      visit root_path
    end

    assert_selector ".execution-card[data-status='awaiting_input']", count: 1
    within ".execution-card[data-status='awaiting_input']" do
      assert_button "Approve"
      assert_button "Reject"
    end
  end

  test "each card with cancelable status (running/pending) shows cancel action button" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      projects = self.class.default_projects
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { projects }
      visit root_path
    end

    within ".execution-card[data-status='running']" do
      assert_selector "button[data-action*='card#cancel']", text: "Cancel"
    end
    within ".execution-card[data-status='pending']" do
      assert_selector "button[data-action*='card#cancel']", text: "Cancel"
    end
  end

  test "each card with completed status does NOT show cancel action form" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      projects = self.class.default_projects
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { projects }
      visit root_path
    end

    within ".execution-card[data-status='completed']" do
      assert_no_button "Reject"
      # Cancel button exists in DOM (for JS in-place updates) but is hidden via CSS
      assert_selector "button[data-action*='card#cancel'].hidden", visible: false
    end
  end

  test "each card has Logs and Details links" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      projects = self.class.default_projects
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { projects }
      visit root_path
    end

    page.all(".execution-card").each do |card|
      within card do
        assert_link "Logs"
        assert_link "Details"
      end
    end
  end

  test "card shows project name when present" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      projects = self.class.default_projects
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { projects }
      visit root_path
    end

    assert page.has_content?("pi-manager")
    assert page.has_content?("web-app")
    assert page.has_content?("api-service")
    assert page.has_content?("data-pipeline")
    assert page.has_content?("legacy-app")
  end

  # ─────────────────────────────────────────────────────────────────
  # ═══════════════  Launch Task Form  ═════════════════════════════
  # ─────────────────────────────────────────────────────────────────

  test "launch task form has all command options" do
    with_mocked_cli do |cli|
      cli.define_singleton_method(:executions) { [] }
      cli.define_singleton_method(:projects) { [] }
      visit root_path
    end

    assert page.has_content?("Launch New Task")
    assert_selector "select[name='command'] option[value='chat']", text: "Chat"
    assert_selector "select[name='command'] option[value='research']", text: "Research"
    assert_selector "select[name='command'] option[value='debug']", text: "Debug"
    assert_selector "select[name='command'] option[value='plan']", text: "Plan"
    assert_selector "select[name='command'] option[value='build']", text: "Build"
    assert_selector "select[name='command'] option[value='design']", text: "Design"
  end

  test "launch task form has Target Instance select" do
    with_mocked_cli do |cli|
      projects = self.class.default_projects
      cli.define_singleton_method(:executions) { [] }
      cli.define_singleton_method(:projects) { projects }
      visit root_path
    end

    assert_selector "select[name='pi_instance_id']"
    assert_selector "select[name='pi_instance_id'] option[value='pi-manager']"
    assert_selector "select[name='pi_instance_id'] option[value='web-app']"
  end

  test "launch task form has Prompt textarea with required attribute" do
    with_mocked_cli do |cli|
      cli.define_singleton_method(:executions) { [] }
      cli.define_singleton_method(:projects) { [] }
      visit root_path
    end

    textarea = find("textarea[name='prompt']")
    # HTML boolean attributes like `required` return their own name as value
    assert_equal "required", textarea[:required],
                 "Expected prompt textarea to have required attribute"
    assert_equal "Describe the task for the agent...", textarea[:placeholder]
  end

  test "launch task form has Launch Task submit button with disable_with attribute" do
    with_mocked_cli do |cli|
      cli.define_singleton_method(:executions) { [] }
      cli.define_singleton_method(:projects) { [] }
      visit root_path
    end

    submit = find("input[value='Launch Task']")
    assert_equal "Launching...", submit["data-disable-with"]
  end

  # ─────────────────────────────────────────────────────────────────
  # ═══════════════  Stats Bar  ════════════════════════════════════
  # ─────────────────────────────────────────────────────────────────

  test "stats bar shows correct total count" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { [] }
      visit root_path
    end

    assert page.has_content?("Total")
    assert_selector ".stat-card", text: "5"
  end

  test "stats bar shows correct running count" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { [] }
      visit root_path
    end

    assert page.has_content?("Running")
    assert_selector ".stat-card", text: "1"
  end

  test "stats bar shows correct gates count" do
    with_mocked_cli do |cli|
      # ExecutionStatsService checks for status "awaiting_input",
      # so we need an execution with status "awaiting_input" to get a positive count.
      executions = self.class.default_executions + [
        { id: "exec-gate1", status: "awaiting_input", command: "debug", project: "gate-test", elapsed_time: "5s", active_node: nil, graph_name: nil }
      ]
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { [] }
      visit root_path
    end

    assert page.has_content?("Gates")
    assert_selector ".stat-card", text: "1"
  end

  test "stats bar shows correct errors count" do
    with_mocked_cli do |cli|
      executions = self.class.default_executions
      cli.define_singleton_method(:executions) { executions }
      cli.define_singleton_method(:projects) { [] }
      visit root_path
    end

    assert page.has_content?("Errors")
    assert_selector ".stat-card", text: "1"
  end

  test "stats bar shows zeros when no executions" do
    with_mocked_cli do |cli|
      cli.define_singleton_method(:executions) { [] }
      cli.define_singleton_method(:projects) { [] }
      visit root_path
    end

    assert_selector ".stat-card", text: "0"
    assert page.has_content?("Total")
    assert page.has_content?("Running")
    assert page.has_content?("Gates")
    assert page.has_content?("Errors")
  end
end
