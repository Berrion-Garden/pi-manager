class PiInstancesController < ApplicationController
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
    @project = @instances.find { |p| p[:name] == params[:id] || p[:id] == params[:id] }
    if @project.nil?
      render file: Rails.root.join("public/404.html"), status: :not_found
      return
    end
    result = @cli_helper.project_executions(@project[:name])
    @executions = result[:all]
    @active_executions = result[:active]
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
