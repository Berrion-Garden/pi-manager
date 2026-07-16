# frozen_string_literal: true

require "test_helper"

class ExtensionsHelperTest < ActionView::TestCase
  test "extension_type_badge_class returns npm lg badge" do
    result = extension_type_badge_class("npm", size: :lg)
    assert_includes result, "bg-blue-900/40"
    assert_includes result, "text-blue-300"
    assert_includes result, "rounded-lg"
    assert_includes result, "text-sm"
  end

  test "extension_type_badge_class returns npm sm badge" do
    result = extension_type_badge_class("npm")
    assert_includes result, "bg-blue-900/40"
    assert_includes result, "text-blue-300"
    assert_includes result, "rounded"
    assert_includes result, "text-xs"
  end

  test "extension_type_badge_class returns other lg badge" do
    result = extension_type_badge_class("git", size: :lg)
    assert_includes result, "bg-amber-900/40"
    assert_includes result, "text-amber-300"
    assert_includes result, "rounded-lg"
    assert_includes result, "text-sm"
  end

  test "extension_type_badge_class returns other sm badge" do
    result = extension_type_badge_class("local")
    assert_includes result, "bg-amber-900/40"
    assert_includes result, "text-amber-300"
    assert_includes result, "rounded"
    assert_includes result, "text-xs"
  end
end
