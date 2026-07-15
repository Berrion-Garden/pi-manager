class ExecutionsController < ApplicationController
  def index
    render json: { executions: [] }
  end

  def list
    render json: { executions: [] }
  end

  def status
    render json: { id: params[:id], status: "unknown" }
  end

  def logs
    render json: { id: params[:id], logs: "" }
  end

  def approve
    render json: { id: params[:id], approved: true }
  end

  def reject
    render json: { id: params[:id], rejected: true, reason: params[:reason] }
  end
end
