require "test_helper"

# Minimal test controller that includes the ErrorHandling concern.
# Must be top-level so Rails route resolution can find it.
class ErrorHandlingTestController < ActionController::Base
  include ErrorHandling

  def argument_error_action
    raise ArgumentError, "Reason cannot be blank"
  end

  def cli_error_action
    raise PiManager::CliHelper::Error.new("CLI crashed", stderr: "permission denied")
  end

  def cli_error_no_stderr_action
    raise PiManager::CliHelper::Error.new("generic cli error")
  end

  def standard_error_action
    raise RuntimeError, "Something went wrong"
  end

  def render_json_error_action
    render_json_error(:not_found, "Resource not found")
  end

  def render_json_success_action
    render_json_success(data: "hello")
  end

  def render_json_success_empty_action
    render_json_success
  end
end

class ErrorHandlingTest < ActionDispatch::IntegrationTest
  setup do
    @routes = ActionDispatch::Routing::RouteSet.new

    @routes.draw do
      get "argument_error" => "error_handling_test#argument_error_action"
      get "cli_error"      => "error_handling_test#cli_error_action"
      get "cli_error_no_stderr" => "error_handling_test#cli_error_no_stderr_action"
      get "standard_error" => "error_handling_test#standard_error_action"
      get "render_json_error" => "error_handling_test#render_json_error_action"
      get "render_json_success" => "error_handling_test#render_json_success_action"
      get "render_json_success_empty" => "error_handling_test#render_json_success_empty_action"
    end
  end

  def app
    @routes
  end

  # ── ArgumentError -> 422 Unprocessable Entity ────────────────────

  test "handles ArgumentError with 422 and error message" do
    get "/argument_error"
    assert_response :unprocessable_entity
    body = response.parsed_body
    assert_equal "Reason cannot be blank", body["error"]
  end

  # ── CliHelper::Error -> 502 Bad Gateway ──────────────────────────

  test "handles CliHelper::Error with 502 and stderr" do
    get "/cli_error"
    assert_response :bad_gateway
    body = response.parsed_body
    assert_equal "permission denied", body["error"]
  end

  test "handles CliHelper::Error with 502 and message fallback when no stderr" do
    get "/cli_error_no_stderr"
    assert_response :bad_gateway
    body = response.parsed_body
    assert_equal "generic cli error", body["error"]
  end

  # ── StandardError fallback -> 500 Internal Server Error ──────────

  test "handles StandardError with 500 and message in development" do
    old_env = Rails.env
    Rails.env = ActiveSupport::StringInquirer.new("development")

    get "/standard_error"
    assert_response :internal_server_error
    body = response.parsed_body
    assert_equal "Something went wrong", body["error"]
  ensure
    Rails.env = old_env
  end

  test "handles StandardError with 500 and generic message in production" do
    old_env = Rails.env
    Rails.env = ActiveSupport::StringInquirer.new("production")

    get "/standard_error"
    assert_response :internal_server_error
    body = response.parsed_body
    assert_equal "An unexpected error occurred", body["error"]
  ensure
    Rails.env = old_env
  end

  # ── render_json_error ─────────────────────────────────────────────

  test "render_json_error renders JSON with error and status" do
    get "/render_json_error"
    assert_response :not_found
    body = response.parsed_body
    assert_equal "Resource not found", body["error"]
  end

  # ── render_json_success ──────────────────────────────────────────

  test "render_json_success renders JSON with success and data" do
    get "/render_json_success"
    assert_response :ok
    body = response.parsed_body
    assert_equal true, body["success"]
    assert_equal "hello", body["data"]
  end

  test "render_json_success with no data still renders success" do
    get "/render_json_success_empty"
    assert_response :ok
    body = response.parsed_body
    assert_equal true, body["success"]
  end
end
