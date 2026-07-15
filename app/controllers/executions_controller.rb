class ExecutionsController < ApplicationController
  include ErrorHandling

  before_action :set_cli_helper

  def index
    @executions = @cli_helper.executions
    @stats = stats_from_executions(@executions)
  end

  def show
    @execution = @cli_helper.execution_status(params[:id])
  end

  def list
    render json: @cli_helper.executions
  end

  def status
    render json: @cli_helper.execution_status(params[:id])
  end

  def logs
    @logs = @cli_helper.logs(params[:id])
  end

  def approve
    result = @cli_helper.approve(params[:id])
    if result.success?
      render json: { success: true }
    else
      render json: { error: result.stderr }, status: :bad_gateway
    end
  end

  def reject
    result = @cli_helper.reject(params[:id], params[:reason])
    if result.success?
      render json: { success: true }
    else
      render json: { error: result.stderr }, status: :bad_gateway
    end
  end

  private

  def set_cli_helper
    @cli_helper = PiManager::CliHelper.new
  end
end
