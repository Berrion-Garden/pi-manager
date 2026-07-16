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

  # --- Cross-Reference Sync Test ---
  # STATUS_DOT_CLASSES (executions_helper.rb), status_config.js (statusConfig, dotColors, badgeColors, labels)
  # MUST stay in sync. Adding/removing a status from any one file without updating the others is a bug.
  test "JS status mappings are in sync with Ruby helper" do
    ruby_keys = ExecutionsHelper::STATUS_DOT_CLASSES.keys.sort

    rails_root = Rails.root

    status_config_path = rails_root.join("app/javascript/controllers/status_config.js")

    status_config_keys = extract_js_object_keys(status_config_path.to_s, "statusConfig")
    dot_colors_keys = extract_js_object_keys(status_config_path.to_s, "dotColors")
    badge_colors_keys = extract_js_object_keys(status_config_path.to_s, "badgeColors")
    labels_keys = extract_js_object_keys(status_config_path.to_s, "labels")

    # Ruby → JS: every Ruby status key must exist in every JS mapping
    assert_empty ruby_keys - status_config_keys,
      "Ruby keys missing from status_config.js statusConfig: #{ruby_keys - status_config_keys}"
    assert_empty ruby_keys - dot_colors_keys,
      "Ruby keys missing from status_config.js dotColors: #{ruby_keys - dot_colors_keys}"
    assert_empty ruby_keys - badge_colors_keys,
      "Ruby keys missing from status_config.js badgeColors: #{ruby_keys - badge_colors_keys}"
    assert_empty ruby_keys - labels_keys,
      "Ruby keys missing from status_config.js labels: #{ruby_keys - labels_keys}"

    # JS → Ruby: every JS key must exist in Ruby helper (symmetry)
    assert_empty status_config_keys - ruby_keys,
      "status_config.js statusConfig keys missing from Ruby helper: #{status_config_keys - ruby_keys}"
    assert_empty dot_colors_keys - ruby_keys,
      "status_config.js dotColors keys missing from Ruby helper: #{dot_colors_keys - ruby_keys}"
    assert_empty badge_colors_keys - ruby_keys,
      "status_config.js badgeColors keys missing from Ruby helper: #{badge_colors_keys - ruby_keys}"
    assert_empty labels_keys - ruby_keys,
      "status_config.js labels keys missing from Ruby helper: #{labels_keys - ruby_keys}"
  end

  private

  # Extract symbol keys from a JS object literal like:
  #   static statusConfig = { running: { ... }, completed: { ... } }
  # or:
  #   export const statusConfig = { running: { ... }, completed: { ... } }
  # Reads the file, finds the declaration matching one of the supported patterns,
  # tracks brace depth to find the closing `}`, then scans for `word:` keys after
  # removing inner brace blocks and string literals (to avoid false positives
  # from inner object keys like dotClass/badgeClass/label).
  def extract_js_object_keys(file_path, object_name)
    lines = File.readlines(file_path)

    # Try `static #{object_name}` first, then `export const #{object_name}`
    patterns = [ "static #{object_name}", "export const #{object_name}" ]
    start_idx = nil
    matched_pattern = nil
    patterns.each do |pat|
      idx = lines.index { |l| l.include?(pat) && l.include?("=") }
      if idx
        start_idx = idx
        matched_pattern = pat
        break
      end
    end
    raise "Could not find #{object_name} (tried #{patterns.join(', ')}) in #{file_path}" unless start_idx

    keys = []
    depth = 0

    (start_idx...lines.length).each do |idx|
      raw_line = lines[idx]
      # Remove string literals before any processing
      line = raw_line.gsub(/'(?:[^'\\]|\\.)*'/, "  ").gsub(/"(?:[^"\\]|\\.)*"/, "  ")

      if depth == 0
        # Find the opening brace
        brace_pos = line.index("{")
        next unless brace_pos

        remainder = line[(brace_pos + 1)..]
        depth = 1
        # Scan remainder after the opening brace (handles inline keys)
        cleaned = remove_inner_braces(remainder)
        keys.concat(cleaned.scan(/(\w+):/).flatten)
        # Account for additional braces on this line beyond the opening one
        depth += line.count("{") - line.count("}") - 1
      else
        opens = line.count("{")
        closes = line.count("}")
        depth += opens - closes

        break if depth <= 0

        # Remove inner brace blocks so inner-object keys (dotClass, etc.)
        # are not picked up as outer-level keys.
        cleaned = remove_inner_braces(line)
        keys.concat(cleaned.scan(/(\w+):/).flatten)
      end
    end

    keys.uniq.sort
  end

  # Remove all balanced inner brace blocks { ... } from text.
  # Repeatedly removes innermost pairs until no more remain.
  # Example: "running: { dotClass: 'x', pulse: true }" → "running: "
  def remove_inner_braces(text)
    result = text.dup
    loop do
      new_result = result.gsub(/\{[^{}]*\}/, "")
      break if new_result == result
      result = new_result
    end
    result
  end
end
