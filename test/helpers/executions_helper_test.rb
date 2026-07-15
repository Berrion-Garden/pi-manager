require "test_helper"

class ExecutionsHelperTest < ActionView::TestCase
  test "status_dot_class returns correct class for completed" do
    assert_equal "bg-green-500", status_dot_class("completed")
  end

  test "status_dot_class returns correct class for running" do
    assert_equal "bg-blue-500", status_dot_class("running")
  end

  test "status_dot_class returns correct class for failed" do
    assert_equal "bg-red-500", status_dot_class("failed")
  end

  test "status_dot_class returns correct class for pending" do
    assert_equal "bg-yellow-500", status_dot_class("pending")
  end

  test "status_dot_class returns correct class for approved" do
    assert_equal "bg-green-500", status_dot_class("approved")
  end

  test "status_dot_class returns correct class for rejected" do
    assert_equal "bg-red-500", status_dot_class("rejected")
  end

  test "status_dot_class returns correct class for error" do
    assert_equal "bg-red-500", status_dot_class("error")
  end

  test "status_dot_class returns default for unknown status" do
    assert_equal "bg-gray-500", status_dot_class("unknown")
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

  test "status_label returns correct label for approved" do
    assert_equal "Approved", status_label("approved")
  end

  test "status_label returns correct label for rejected" do
    assert_equal "Rejected", status_label("rejected")
  end

  test "status_label returns correct label for error" do
    assert_equal "Error", status_label("error")
  end

  test "status_label fallback for unknown status" do
    assert_equal "Unknown", status_label("unknown")
  end

  test "format_timestamp returns nil for nil input" do
    assert_nil format_timestamp(nil)
  end

  test "format_timestamp returns string for valid timestamp" do
    time = 5.minutes.ago
    result = format_timestamp(time)
    assert_includes result, "ago"
  end

  test "format_timestamp falls back to to_s on unparseable input" do
    result = format_timestamp(true)
    assert_equal "true", result
  end

  test "stats_from_executions computes correct stats with string keys" do
    executions = [
      { "status" => "completed" },
      { "status" => "running" },
      { "status" => "failed" },
      { "status" => "gates" },
      { "status" => "pending" }
    ]

    stats = stats_from_executions(executions)
    assert_equal 1, stats[:gates]
    assert_equal 1, stats[:errors]
    assert_equal 1, stats[:running]
    assert_equal 5, stats[:total]
  end

  test "stats_from_executions computes correct stats with symbol keys" do
    executions = [
      { status: "completed" },
      { status: "running" },
      { status: "failed" },
      { status: "gates" },
      { status: "rejected" },
      { status: "error" }
    ]

    stats = stats_from_executions(executions)
    assert_equal 1, stats[:gates]
    assert_equal 3, stats[:errors]
    assert_equal 1, stats[:running]
    assert_equal 6, stats[:total]
  end

  test "stats_from_executions returns zeros for nil" do
    stats = stats_from_executions(nil)
    assert_equal 0, stats[:gates]
    assert_equal 0, stats[:errors]
    assert_equal 0, stats[:running]
    assert_equal 0, stats[:total]
  end

  test "stats_from_executions returns zeros for empty array" do
    stats = stats_from_executions([])
    assert_equal 0, stats[:gates]
    assert_equal 0, stats[:errors]
    assert_equal 0, stats[:running]
    assert_equal 0, stats[:total]
  end
end
