class PiInstancesController < ApplicationController
  include ErrorHandling

  before_action :set_cli_helper

  def index
    @projects = @cli_helper.projects
  rescue Errno::ENOENT => e
    @cli_error = "Pi server (bob_26) is not reachable."
    @projects = []
  end

  def show
    @project = @cli_helper.projects.find { |p| p[:name] == params[:id] || p[:name].to_s == params[:id].to_s }
    if @project.nil?
      render file: Rails.root.join("public/404.html"), status: :not_found
      return
    end
    @instances = [ @project ]
    @executions = @cli_helper.executions.select { |e| e[:project] == @project[:name] }
  end

  private

  def set_cli_helper
    @cli_helper = PiManager::CliHelper.new
  end
end
