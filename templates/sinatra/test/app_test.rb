require 'minitest/autorun'
require 'rack/test'
require_relative '../app'

class AppTest < Minitest::Test
  include Rack::Test::Methods

  def app
    App
  end

  def test_greeting
    get '/hello/Ada'
    assert_equal 'Hello, Ada!', last_response.body
  end
end
