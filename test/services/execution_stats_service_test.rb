require "test_helper"

class ExecutionStatsServiceTest < ActiveSupport::TestCase
  test "computes correct stats with string keys" do
    executions = [
      { "status" => "completed" },
      { "status" => "running" },
      { "status" => "failed" },
      { "status" => "awaiting_input" },
      { "status" => "pending" }
    ]

    stats = ExecutionStatsService.call(executions)
    assert_equal 1, stats[:gates]
    assert_equal 1, stats[:errors]
    assert_equal 1, stats[:running]
    assert_equal 5, stats[:total]
  end

  test "computes correct stats with symbol keys" do
    executions = [
      { status: "completed" },
      { status: "running" },
      { status: "failed" },
      { status: "awaiting_input" },
      { status: "rejected" },
      { status: "error" }
    ]

    stats = ExecutionStatsService.call(executions)
    assert_equal 1, stats[:gates]
    assert_equal 3, stats[:errors]
    assert_equal 1, stats[:running]
    assert_equal 6, stats[:total]
  end

  test "returns zeros for nil" do
    stats = ExecutionStatsService.call(nil)
    assert_equal 0, stats[:gates]
    assert_equal 0, stats[:errors]
    assert_equal 0, stats[:running]
    assert_equal 0, stats[:total]
  end

  test "returns zeros for empty array" do
    stats = ExecutionStatsService.call([])
    assert_equal 0, stats[:gates]
    assert_equal 0, stats[:errors]
    assert_equal 0, stats[:running]
    assert_equal 0, stats[:total]
  end
end
