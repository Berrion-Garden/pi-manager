class ExecutionsController < ApplicationController

  before_action :set_cli_helper

  def index
    @executions = @cli_helper.executions
    @stats = ExecutionStatsService.call(@executions)
    @instances = @cli_helper.projects
  rescue Errno::ENOENT => e
    Rails.logger.error("CLI unreachable in executions#index: #{e.message}")
    @cli_error = "Pi server (bob_26) is not reachable. Start the server or check your PATH."
    @executions = []
    @stats = ExecutionStatsService.call([])
    @instances = []
  rescue StandardError => e
    Rails.logger.error("Failed to load executions index: #{e.message}")
    @executions = [] unless defined?(@executions)
    @stats = ExecutionStatsService.call([]) unless defined?(@stats)
    @instances = [] unless defined?(@instances)
  end

  def show
    @execution = @cli_helper.execution_status(params[:id])
  rescue StandardError => e
    Rails.logger.error("Failed to fetch execution status: #{e.message}")
    redirect_to executions_path, alert: "Could not load execution details."
  end

  def list
    render json: @cli_helper.executions
  rescue StandardError => e
    Rails.logger.error("Failed to list executions: #{e.message}")
    render json: { error: "CLI unreachable" }, status: :service_unavailable
  end

  def status
    render json: @cli_helper.execution_status(params[:id])
  rescue StandardError => e
    Rails.logger.error("Failed to fetch execution status: #{e.message}")
    render json: { error: "CLI unreachable" }, status: :service_unavailable
  end

  def logs
    @logs = @cli_helper.logs(params[:id])
  rescue StandardError => e
    Rails.logger.error("Failed to fetch logs for #{params[:id]}: #{e.message}")
    redirect_to executions_path, alert: "Could not load logs. Server may be unreachable."
  end

  def approve
    result = @cli_helper.approve(params[:id])
    if result.success?
      render json: { success: true }
    else
      render json: { error: result.stderr }, status: :bad_gateway
    end
  rescue StandardError => e
    Rails.logger.error("Failed to approve execution #{params[:id]}: #{e.message}")
    render json: { error: "CLI unreachable" }, status: :service_unavailable
  end

  def reject
    result = @cli_helper.reject(params[:id], params[:reason])
    if result.success?
      render json: { success: true }
    else
      render json: { error: result.stderr }, status: :bad_gateway
    end
  rescue ArgumentError => e
    Rails.logger.error("Failed to reject execution #{params[:id]}: #{e.message}")
    render json: { error: e.message }, status: :unprocessable_entity
  rescue StandardError => e
    Rails.logger.error("Failed to reject execution #{params[:id]}: #{e.message}")
    render json: { error: "CLI unreachable" }, status: :service_unavailable
  end

  def cancel
    result = @cli_helper.cancel(params[:id])
    if result.success?
      render json: { success: true }
    else
      render json: { error: result.stderr }, status: :bad_gateway
    end
  rescue StandardError => e
    Rails.logger.error("Failed to cancel execution #{params[:id]}: #{e.message}")
    render json: { error: "CLI unreachable" }, status: :service_unavailable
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
  rescue StandardError => e
    Rails.logger.error("Failed to launch execution: #{e.message}")
    render json: { error: "CLI unreachable" }, status: :service_unavailable
  end

  private

  def set_cli_helper
    @cli_helper = PiManager::CliHelper.new
  end
end
