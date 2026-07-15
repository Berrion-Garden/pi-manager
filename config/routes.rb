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

    defaults format: :json do
      member do
        get :status
        post :approve
        post :reject
      end
    end
  end

  resources :pi_instances, only: [ :index, :show ]

  root "executions#index"
end
