Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  resources :executions, only: [ :index, :show ] do
    collection do
      get :list
      post :launch
    end

    member do
      get :logs
      post :cancel
    end

    # JSON status endpoint for external tooling / debugging
    defaults format: :json do
      member do
        get :status
        post :approve
        post :reject
      end
    end
  end

  resources :pi_instances, only: [ :index, :show ]

  # PWA
  get "manifest" => "rails/pwa#manifest", as: :pwa_manifest
  get "service-worker" => "rails/pwa#service_worker", as: :pwa_service_worker

  root "executions#index"
end
