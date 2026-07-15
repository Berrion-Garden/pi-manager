class PiInstancesController < ApplicationController
  def index
    render json: { pi_instances: [] }
  end

  def show
    render json: { id: params[:id], status: "unknown" }
  end
end
