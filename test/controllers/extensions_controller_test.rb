# frozen_string_literal: true

require "test_helper"
require "ostruct"

class ExtensionsControllerTest < ActionDispatch::IntegrationTest
  parallelize(workers: 1)

  setup do
    @sample_list = <<~OUTPUT
      User packages:
        npm:test-pkg
          /home/user/.pi/test
      System packages:
        npm:core
          /usr/lib/pi/core
    OUTPUT
    @ok = OpenStruct.new(success?: true, exitstatus: 0)
  end

  test "index lists all extensions" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        get extensions_url
        assert_response :success
        assert_select "h1", text: /π Manager/
        assert_select "h3", text: "npm:test-pkg"
        assert_select "h3", text: "npm:core"
      end
    end
  end

  test "index shows empty state" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ "", "", @ok ]) do
        get extensions_url
        assert_response :success
        assert_select "p", text: "No extensions installed"
      end
    end
  end

  test "index shows version badge" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        get extensions_url
        assert_response :success
        assert_select "span.rounded-full", text: /.+/  # version badge present
      end
    end
  end

  test "index shows stats bar with counts" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        get extensions_url
        assert_response :success
        # Sample data has 2 extensions: npm:test-pkg (user), npm:core (system)
        assert_select "span", text: "2"  # total
        assert_select "span", text: "1", minimum: 1  # user_count or system_count
      end
    end
  end

  test "index shows config panel with values" do
    File.stub(:executable?, true) do
      config_data = { "provider" => "openai", "model" => "gpt-4", "temperature" => "0.7" }

      cli_instance = PiManager::CliHelper.new
      cli_instance.stub(:config, config_data) do
        PiManager::CliHelper.stub(:new, cli_instance) do
          Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
            get extensions_url
            assert_response :success
            assert_select "details" do
              assert_select "summary", text: /Configuration/
            end
            assert_select "span.font-mono", text: "openai"
            assert_select "span.font-mono", text: "gpt-4"
            assert_select "span.font-mono", text: "0.7"
          end
        end
      end
    end
  end

  test "index shows configuration unavailable when config is empty" do
    File.stub(:executable?, true) do
      config_data = {}

      cli_instance = PiManager::CliHelper.new
      cli_instance.stub(:config, config_data) do
        PiManager::CliHelper.stub(:new, cli_instance) do
          Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
            get extensions_url
            assert_response :success
            assert_select "p", text: "Configuration unavailable"
          end
        end
      end
    end
  end

  test "show displays extension detail" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        get extension_url("npm:test-pkg")
        assert_response :success
        assert_select "h1", text: "npm:test-pkg"
      end
    end
  end

  test "show redirects for unknown extension" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        get extension_url("npm:nonexistent")
        assert_redirected_to extensions_path
      end
    end
  end

  test "create installs extension and redirects" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        post extensions_url, params: { source: "npm:new-pkg" }
        assert_redirected_to extensions_path
        assert_equal "Installed: npm:new-pkg", flash[:notice]
      end
    end
  end

  test "create fails without source" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        post extensions_url, params: { source: "" }
        assert_redirected_to extensions_path
        assert_equal "Extension source is required", flash[:alert]
      end
    end
  end

  test "destroy removes extension" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        delete extension_url("npm:test-pkg")
        assert_redirected_to extensions_path
        assert_equal "Removed: npm:test-pkg", flash[:notice]
      end
    end
  end

  test "update_extension updates target" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        post update_extension_extension_url("npm:test-pkg")
        assert_redirected_to extensions_path
        assert_equal "Updated: npm:test-pkg", flash[:notice]
      end
    end
  end

  test "create redirects with alert when install fails" do
    cli_mock = Object.new
    cli_mock.define_singleton_method(:cli_available?) { true }
    cli_mock.define_singleton_method(:install) { |_source| raise PiManager::CliHelper::PiExitError, "Install failed: CLI install failed" }
    PiManager::CliHelper.stub(:new, cli_mock) do
      post extensions_url, params: { source: "npm:fail-pkg" }
      assert_redirected_to extensions_path
      assert_match /Install failed/, flash[:alert]
    end
  end

  test "destroy redirects with alert when remove fails" do
    cli_mock = Object.new
    cli_mock.define_singleton_method(:cli_available?) { true }
    cli_mock.define_singleton_method(:remove) { |_name| raise PiManager::CliHelper::PiExitError, "Remove failed: CLI remove failed" }
    PiManager::CliHelper.stub(:new, cli_mock) do
      delete extension_url("npm:test-pkg")
      assert_redirected_to extensions_path
      assert_match /Remove failed/, flash[:alert]
    end
  end

  test "update_extension redirects with alert when id is blank" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        post "/extensions/%20/update_extension"
        assert_redirected_to extensions_path
        assert_equal "Extension ID is required", flash[:alert]
      end
    end
  end

  test "update_extension redirects with alert when update fails" do
    cli_mock = Object.new
    cli_mock.define_singleton_method(:cli_available?) { true }
    cli_mock.define_singleton_method(:update) { |_target| raise PiManager::CliHelper::PiExitError, "Update failed: CLI update failed" }
    PiManager::CliHelper.stub(:new, cli_mock) do
      post update_extension_extension_url("npm:test-pkg")
      assert_redirected_to extensions_path
      assert_match /Update failed/, flash[:alert]
    end
  end

  test "pi_status returns JSON with version and count" do
    sample = "User packages:\n  npm:test\n    /path\n"
    ok = OpenStruct.new(success?: true, exitstatus: 0)
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ sample, "", ok ]) do
        get pi_status_url
        assert_response :success
        json = response.parsed_body
        assert json.key?("version")
        assert json.key?("cli_available")
        assert json.key?("extension_count")
        assert json["extension_count"] >= 0
      end
    end
  end

  test "index shows error when pi CLI unavailable" do
    fail = OpenStruct.new(success?: false, exitstatus: 1)
    Open3.stub(:capture3, [ "", "", fail ]) do
      get extensions_url
      assert_response :success
      assert_select "h2", text: /Pi CLI Not Available/
    end
  end
end
