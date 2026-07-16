# frozen_string_literal: true

class ApplicationController < ActionController::Base
  # Only allow modern browsers supporting webp images, web push, badges, import maps, CSS nesting, and CSS :has.
  allow_browser versions: :modern

  # Changes to the importmap will invalidate the etag for HTML responses
  stale_when_importmap_changes

  protect_from_forgery with: :null_session, if: -> { request.format.json? }

  # Global error handling safety net for unexpected errors
  rescue_from StandardError do |e|
    Rails.logger.error("Unhandled exception: #{e.class}: #{e.message}\n#{e.backtrace&.first(5)&.join("\n")}")

    respond_to do |format|
      format.json { render json: { error: "Internal server error" }, status: :internal_server_error }
      format.html { render file: Rails.root.join("public/500.html"), status: :internal_server_error, layout: false }
      format.any  { head :internal_server_error }
    end
  end
end
