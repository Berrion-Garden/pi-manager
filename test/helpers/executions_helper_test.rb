require "test_helper"

class ExecutionsHelperTest < ActionView::TestCase
  test "status_dot_class returns correct class for completed" do
    assert_equal "dot-completed", status_dot_class("completed")
  end

  test "status_dot_class returns correct class for running" do
    assert_equal "dot-running", status_dot_class("running")
  end

  test "status_dot_class returns correct class for failed" do
    assert_equal "dot-failed", status_dot_class("failed")
  end

  test "status_dot_class returns correct class for awaiting_input" do
    assert_equal "dot-awaiting", status_dot_class("awaiting_input")
  end

  test "status_dot_class returns correct class for pending" do
    assert_equal "dot-pending", status_dot_class("pending")
  end

  test "status_dot_class returns correct class for cancelled" do
    assert_equal "dot-cancelled", status_dot_class("cancelled")
  end

  test "status_dot_class returns correct class for error" do
    assert_equal "dot-error", status_dot_class("error")
  end

  test "status_dot_class returns default for unknown status" do
    assert_equal "dot-unknown", status_dot_class("unknown")
  end

  test "status_badge_class returns correct class for completed" do
    assert_equal "badge-completed", status_badge_class("completed")
  end

  test "status_badge_class returns correct class for running" do
    assert_equal "badge-running", status_badge_class("running")
  end

  test "status_badge_class returns correct class for failed" do
    assert_equal "badge-failed", status_badge_class("failed")
  end

  test "status_badge_class returns correct class for awaiting_input" do
    assert_equal "badge-awaiting", status_badge_class("awaiting_input")
  end

  test "status_badge_class returns correct class for pending" do
    assert_equal "badge-pending", status_badge_class("pending")
  end

  test "status_badge_class returns correct class for cancelled" do
    assert_equal "badge-cancelled", status_badge_class("cancelled")
  end

  test "status_badge_class returns correct class for error" do
    assert_equal "badge-error", status_badge_class("error")
  end

  test "status_badge_class returns default for unknown status" do
    assert_equal "badge-unknown", status_badge_class("unknown")
  end

  test "can_cancel? returns true for running" do
    assert can_cancel?("running")
  end

  test "can_cancel? returns true for pending" do
    assert can_cancel?("pending")
  end

  test "can_cancel? returns true for awaiting_input" do
    assert can_cancel?("awaiting_input")
  end

  test "can_cancel? returns false for completed" do
    assert_not can_cancel?("completed")
  end

  test "can_cancel? returns false for failed" do
    assert_not can_cancel?("failed")
  end

  test "can_cancel? returns false for cancelled" do
    assert_not can_cancel?("cancelled")
  end

  test "can_cancel? returns false for error" do
    assert_not can_cancel?("error")
  end

  test "status_label returns correct label for completed" do
    assert_equal "Completed", status_label("completed")
  end

  test "status_label returns correct label for running" do
    assert_equal "Running", status_label("running")
  end

  test "status_label returns correct label for failed" do
    assert_equal "Failed", status_label("failed")
  end

  test "status_label returns correct label for pending" do
    assert_equal "Pending", status_label("pending")
  end

  test "status_label returns correct label for awaiting_input" do
    assert_equal "Awaiting Input", status_label("awaiting_input")
  end

  test "status_label returns correct label for cancelled" do
    assert_equal "Cancelled", status_label("cancelled")
  end

  test "status_label returns correct label for error" do
    assert_equal "Error", status_label("error")
  end

  test "status_label fallback for unknown status" do
    assert_equal "Unknown", status_label("unknown")
  end

  # --- Issue 1: running? tests ---

  test "running? returns true for running" do
    assert running?("running")
  end

  test "running? returns false for completed" do
    assert_not running?("completed")
  end

  test "running? returns false for failed" do
    assert_not running?("failed")
  end

  test "running? returns false for pending" do
    assert_not running?("pending")
  end

  # --- Issue 1: awaiting_input? tests ---

  test "awaiting_input? returns true for awaiting_input" do
    assert awaiting_input?("awaiting_input")
  end

  test "awaiting_input? returns false for running" do
    assert_not awaiting_input?("running")
  end

  test "awaiting_input? returns false for pending" do
    assert_not awaiting_input?("pending")
  end

  # --- Issue 2: nil/empty/symbol fallback for status_dot_class ---

  test "status_dot_class returns default for nil" do
    assert_equal "dot-unknown", status_dot_class(nil)
  end

  test "status_dot_class returns default for empty string" do
    assert_equal "dot-unknown", status_dot_class("")
  end

  # --- Issue 2: nil/empty/symbol fallback for status_badge_class ---

  test "status_badge_class returns default for nil" do
    assert_equal "badge-unknown", status_badge_class(nil)
  end

  test "status_badge_class returns default for empty string" do
    assert_equal "badge-unknown", status_badge_class("")
  end

  # --- Issue 2: nil/empty/symbol fallback for can_cancel? ---

  test "can_cancel? returns false for nil" do
    assert_not can_cancel?(nil)
  end

  test "can_cancel? returns false for empty string" do
    assert_not can_cancel?("")
  end

  # --- Issue 2: nil fallback for status_label ---

  test "status_label returns empty string for nil" do
    assert_equal "", status_label(nil)
  end

  # --- Issue 2: nil fallback for running? and awaiting_input? ---

  test "running? returns false for nil" do
    assert_not running?(nil)
  end

  test "awaiting_input? returns false for nil" do
    assert_not awaiting_input?(nil)
  end

  # --- Issue 3: can_cancel? unknown status ---

  test "can_cancel? returns false for unknown" do
    assert_not can_cancel?("unknown")
  end
end
