class ExecutionsController < ApplicationController
  include ErrorHandling

  before_action :set_cli_helper

  def index
    @executions = @cli_helper.executions
    @stats = stats_from_executions(@executions)
    @instances = @cli_helper.projects rescue []
  rescue Errno::ENOENT => e
    @cli_error = "Pi server (bob_26) is not reachable. Start the server or check your PATH."
    @executions = []
    @stats = { total: 0, running: 0, gates: 0, errors: 0 }
    @instances = []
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

  def cancel
    result = @cli_helper.cancel(params[:id])
    if result.success?
      render json: { success: true }
    else
      render json: { error: result.stderr }, status: :bad_gateway
    end
  end

  def launch
    result = @cli_helper.launch(
      command: params[:command],
      prompt: params[:prompt],
      directory: params[:directory]
    )
    if result.success?
      render json: { id: result.stdout.strip }, status: :created
    else
      render json: { error: result.stderr }, status: :bad_gateway
    end
  end

  private

  def set_cli_helper
    @cli_helper = PiManager::CliHelper.new
  end

  def stats_from_executions(executions)
    ExecutionStatsService.call(executions)
  end
end
