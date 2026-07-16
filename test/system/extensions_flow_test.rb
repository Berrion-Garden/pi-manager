# frozen_string_literal: true

require "application_system_test_case"
require "ostruct"

class ExtensionsFlowTest < ApplicationSystemTestCase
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

  test "dashboard loads with dark theme and header" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        visit extensions_url

        assert_selector "div.bg-slate-950"
        assert_text "π Manager"
      end
    end
  end

  test "dashboard shows version and stats" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        visit extensions_url

        # Version badge present (will show parsed output since both calls are stubbed with same data)
        assert_selector "span.rounded-full"
        # Stats bar shows counts
        assert_text "Extensions:"
        assert_text "User:"
        assert_text "System:"
      end
    end
  end

  test "extension cards render with details and action buttons" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        visit extensions_url

        assert_text "npm:test-pkg"
        assert_text "npm:core"
        assert_text "npm" # type badge
        assert_text "user" # source badge
        assert_text "Remove"
        assert_text "Update"
      end
    end
  end

  test "empty state renders when no extensions" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ "", "", @ok ]) do
        visit extensions_url

        assert_text "No extensions installed"
      end
    end
  end

  test "install form submits valid source" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        visit extensions_url

        fill_in "source", with: "npm:test"
        click_on "Install"

        assert_current_path extensions_path
        assert_text "Installed: npm:test"
      end
    end
  end

  test "install form rejects blank source" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ "", "", @ok ]) do
        visit extensions_url

        click_on "Install"

        assert_current_path extensions_path
        assert_text "Extension source is required"
      end
    end
  end

  test "remove button removes extension" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        visit extensions_url

        first(:button, "Remove").click

        assert_text "Removed: npm:test-pkg"
      end
    end
  end

  test "update button updates extension" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        visit extensions_url

        first(:button, "Update").click

        assert_text "Updated: npm:test-pkg"
      end
    end
  end

  test "show page displays extension detail" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        visit extension_url("npm:test-pkg")

        assert_text "npm:test-pkg"
        assert_text "npm" # type badge
        assert_text "/home/user/.pi/test" # path
      end
    end
  end

  test "show page has back link to index" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        visit extension_url("npm:test-pkg")

        find("a[aria-label='Back to extensions']").click

        assert_current_path extensions_path
        assert_text "π Manager"
      end
    end
  end

  test "show page redirects for unknown extension" do
    File.stub(:executable?, true) do
      Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
        visit extension_url("npm:nonexistent")

        assert_current_path extensions_path
        assert_text "Extension 'npm:nonexistent' not found"
      end
    end
  end

  test "dashboard shows config panel" do
    File.stub(:executable?, true) do
      config_data = { "provider" => "openai", "model" => "gpt-4" }

      cli_instance = PiManager::CliHelper.new
      cli_instance.stub(:config, config_data) do
        PiManager::CliHelper.stub(:new, cli_instance) do
          Open3.stub(:capture3, [ @sample_list, "", @ok ]) do
            visit extensions_url

            assert_selector "details"
            assert_text "Configuration"
            assert_text "openai"
            assert_text "gpt-4"
          end
        end
      end
    end
  end

  test "dashboard shows cli unavailable error" do
    fail = OpenStruct.new(success?: false, exitstatus: 1)
    Open3.stub(:capture3, [ "", "", fail ]) do
      visit extensions_url

      assert_text "Pi CLI Not Available"
    end
  end
end
