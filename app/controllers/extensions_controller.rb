# frozen_string_literal: true

class ExtensionsController < ApplicationController
  before_action :check_cli_available, only: [ :create, :destroy, :update_extension ]

  rescue_from PiManager::CliHelper::CliNotAvailableError do |e|
    Rails.logger.error(e.message)
    respond_to do |format|
      format.html { redirect_to extensions_path, alert: "Pi CLI unavailable. #{e.message}" }
      format.json { render json: { error: "Pi CLI unavailable" }, status: :service_unavailable }
    end
  end

  rescue_from PiManager::CliHelper::PiExitError do |e|
    respond_to do |format|
      format.html { redirect_to extensions_path, alert: e.message }
      format.json { render json: { error: e.message }, status: :unprocessable_entity }
    end
  end

  def index
    @cli_available = cli.cli_available?
    @extensions = cli.extensions
    @pi_version = cli.version
    @stats = cli.extension_stats
    @config = cli.config
  end

  def show
    @cli_available = cli.cli_available?
    @extension = cli.extensions.find { |e| e[:name] == params[:id] }
    unless @extension
      redirect_to extensions_path, alert: "Extension '#{params[:id]}' not found"
      nil
    end
  end

  def create
    source = params[:source]&.strip
    unless source.present?
      redirect_to extensions_path, alert: "Extension source is required"
      return
    end

    cli.install(source)
    Rails.cache.delete("cli/extensions")
    redirect_to extensions_path, notice: "Installed: #{source}"
  end

  def destroy
    name = params[:id]
    cli.remove(name)
    Rails.cache.delete("cli/extensions")
    redirect_to extensions_path, notice: "Removed: #{name}"
  end

  def update_extension
    target = params[:id].presence
    unless target
      redirect_to extensions_path, alert: "Extension ID is required"
      return
    end

    cli.update(target)
    Rails.cache.delete("cli/extensions")
    redirect_to extensions_path, notice: "Updated: #{target}"
  end

  def pi_status
    render json: {
      version: cli.version,
      cli_available: cli.cli_available?,
      extension_count: cli.extensions.size
    }
  end

  private

  def cli
    @cli ||= PiManager::CliHelper.new
  end

  def check_cli_available
    @cli_available = cli.cli_available?
    return if @cli_available

    redirect_to root_path, alert: "Pi CLI is not available. Please install pi first."
    nil
  end
end
