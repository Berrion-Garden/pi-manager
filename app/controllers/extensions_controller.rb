# frozen_string_literal: true

class ExtensionsController < ApplicationController
  def index
    @extensions = cli.extensions
    @error = flash[:alert]
    @success = flash[:notice]
  end

  def show
    @extensions = cli.extensions
    @extension = @extensions.find { |e| e[:name] == params[:id] }
    unless @extension
      redirect_to extensions_path, alert: "Extension '#{params[:id]}' not found"
    end
  end

  def create
    source = params[:source]&.strip
    unless source.present?
      redirect_to extensions_path, alert: "Extension source is required"
      return
    end

    begin
      cli.install(source)
      Rails.cache.delete("cli/extensions")
      redirect_to extensions_path, notice: "Installed: #{source}"
    rescue StandardError => e
      redirect_to extensions_path, alert: "Install failed: #{e.message}"
    end
  end

  def destroy
    name = params[:id]
    begin
      cli.remove(name)
      Rails.cache.delete("cli/extensions")
      redirect_to extensions_path, notice: "Removed: #{name}"
    rescue StandardError => e
      redirect_to extensions_path, alert: "Remove failed: #{e.message}"
    end
  end

  def update_extension
    target = params[:id].presence
    begin
      cli.update(target)
      Rails.cache.delete("cli/extensions")
      redirect_to extensions_path, notice: "Updated: #{target || 'pi'}"
    rescue StandardError => e
      redirect_to extensions_path, alert: "Update failed: #{e.message}"
    end
  end

  private

  def cli
    @cli ||= PiManager::CliHelper.new
  end
end
