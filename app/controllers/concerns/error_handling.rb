module ErrorHandling
  extend ActiveSupport::Concern

  included do
    # NOTE: rescue_handlers are checked in reverse declaration order.
    # StandardError MUST be declared first so more specific handlers
    # (ArgumentError, CliHelper::Error) take priority.
    rescue_from StandardError do |e|
      if Rails.env.production?
        render json: { error: "An unexpected error occurred" }, status: :internal_server_error
      else
        render json: { error: e.message }, status: :internal_server_error
      end
    end

    rescue_from PiManager::CliHelper::Error do |e|
      message = e.stderr.presence || e.message
      render json: { error: message }, status: :bad_gateway
    end

    rescue_from ArgumentError do |e|
      render json: { error: e.message }, status: :unprocessable_entity
    end
  end
end
