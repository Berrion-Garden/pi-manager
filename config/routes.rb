Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  resources :executions, only: [:index], defaults: { format: :json } do
    collection do
      get :list
    end
    member do
      get :status
      get :logs
      post :approve
      post :reject
    end
  end

  resources :pi_instances, only: [:index, :show], defaults: { format: :json }

  root "executions#index"
end
