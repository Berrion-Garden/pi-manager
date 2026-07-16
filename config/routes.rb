Rails.application.routes.draw do
  root "extensions#index"

  resources :extensions, only: [ :index, :show, :create, :destroy ] do
    post :update_extension, on: :member
  end

  get "manifest" => "rails/pwa#manifest"
  get "service-worker" => "rails/pwa#service_worker"
  get "pi_status" => "extensions#pi_status"
  get "up" => "rails/health#show", as: :rails_health_check
end
