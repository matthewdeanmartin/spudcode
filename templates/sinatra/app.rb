require 'sinatra/base'

class App < Sinatra::Base
  get '/hello/:name' do
    content_type :text
    "Hello, #{params[:name]}!"
  end
end
