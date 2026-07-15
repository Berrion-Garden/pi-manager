class PiInstancesController < ApplicationController
  include ErrorHandling

  before_action :set_cli_helper

  def index
    @projects = @cli_helper.projects
  rescue Errno::ENOENT => e
    @cli_error = "Pi server (bob_26) is not reachable."
    @projects = []
  rescue StandardError => e
    Rails.logger.error("Failed to load pi instances index: #{e.message}")
    @projects = []
  end

  def show
    @instances = @cli_helper.projects
    @project = @instances.find { |p| p[:name] == params[:id] || p[:name].to_s == params[:id].to_s || p[:id] == params[:id] }
    if @project.nil?
      render file: Rails.root.join("public/404.html"), status: :not_found
      return
    end
    @executions = @cli_helper.executions.select { |e| e[:project] == @project[:name] }
    @active_executions = @executions.select { |e| %w[running pending awaiting_input].include?(e[:status].to_s) }
  rescue StandardError => e
    Rails.logger.error("Failed to load instance #{params[:id]}: #{e.message}")
    @instances = []
    redirect_to pi_instances_path, alert: "Could not load instance details. Server may be unreachable."
  end

  private

  def set_cli_helper
    @cli_helper = PiManager::CliHelper.new
  end
end
