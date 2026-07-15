require "application_system_test_case"

class ExecutionsFlowTest < ApplicationSystemTestCase
  driven_by :rack_test

  test "dashboard loads with dark theme" do
    visit root_path
    assert_selector "body.bg-slate-950"
    assert page.has_content?("Pi Manager")
  end

  test "dashboard shows health dot" do
    visit root_path
    assert_selector "#health-dot"
    assert_selector "#health-dot.bg-emerald-500"
  end

  test "dashboard shows stats bar" do
    visit root_path
    assert page.has_content?("Total")
    assert page.has_content?("Running")
    assert page.has_content?("Gates")
    assert page.has_content?("Errors")
  end

  test "dashboard shows filter toolbar" do
    visit root_path
    assert_selector "input[placeholder='Search executions...']"
    assert page.has_content?("All")
    assert page.has_content?("Running")
    assert page.has_content?("Gate")
    assert page.has_content?("Failed")
    assert page.has_content?("Done")
    assert page.has_content?("Cancelled")
  end

  test "navigation to pi instances" do
    visit root_path
    click_on "Instances"
    assert_current_path pi_instances_path
    assert page.has_content?("Pi Instances")
  end

  test "navigation back to dashboard from instances" do
    visit pi_instances_path
    click_on "Dashboard"
    # Dashboard is at /executions (root route)
    assert_current_path executions_path
  end

  test "dashboard has gate manager button" do
    visit root_path
    assert_selector "#gate-manager-btn"
    assert page.has_content?("Gates")
  end

  test "dashboard has launch task form" do
    visit root_path
    assert page.has_content?("Launch New Task")
    assert_selector "select[name='command']"
    assert_selector "textarea[name='prompt']"
    assert_selector "input[value='Launch Task']"
  end

  test "execution detail page handles missing execution gracefully" do
    visit execution_path(id: "nonexistent-id")
    # Should render without 500 error
    assert page.status_code == 200
  end

  test "pi instances page handles empty state" do
    visit pi_instances_path
    # Should load without errors
    assert page.status_code == 200
  end
end
