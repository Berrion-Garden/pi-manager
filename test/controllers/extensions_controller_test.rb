# frozen_string_literal: true

require "test_helper"
require "ostruct"

class ExtensionsControllerTest < ActionDispatch::IntegrationTest
  setup do
    @sample_list = <<~OUTPUT
      User packages:
        npm:test-pkg
          /home/user/.pi/test
        npm:core
          /usr/lib/pi/core
    OUTPUT
    @ok = OpenStruct.new(success?: true, exitstatus: 0)
  end

  test "index lists all extensions" do
    Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
      get extensions_url
      assert_response :success
      assert_select "h1", text: /π Manager/
      assert_select "h3", text: "npm:test-pkg"
      assert_select "h3", text: "npm:core"
    end
  end

  test "index shows empty state" do
    Open3.stub(:capture3, [ "", "", @ok ]) do
      get extensions_url
      assert_response :success
      assert_select "p", text: "No extensions installed"
    end
  end

  test "show displays extension detail" do
    Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
      get extension_url("npm:test-pkg")
      assert_response :success
      assert_select "h1", text: "npm:test-pkg"
    end
  end

  test "show redirects for unknown extension" do
    Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
      get extension_url("npm:nonexistent")
      assert_redirected_to extensions_path
    end
  end

  test "create installs extension and redirects" do
    Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
      post extensions_url, params: { source: "npm:new-pkg" }
      assert_redirected_to extensions_path
      assert_equal "Installed: npm:new-pkg", flash[:notice]
    end
  end

  test "create fails without source" do
    Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
      post extensions_url, params: { source: "" }
      assert_redirected_to extensions_path
      assert_equal "Extension source is required", flash[:alert]
    end
  end

  test "destroy removes extension" do
    Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
      delete extension_url("npm:test-pkg")
      assert_redirected_to extensions_path
      assert_equal "Removed: npm:test-pkg", flash[:notice]
    end
  end

  test "update_extension updates target" do
    Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
      post update_extension_extension_url("npm:test-pkg")
      assert_redirected_to extensions_path
      assert_equal "Updated: npm:test-pkg", flash[:notice]
    end
  end
end
