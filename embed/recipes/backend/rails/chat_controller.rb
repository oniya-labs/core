# {{NAME}} — Ruby on Rails SSE controller for Oniya UI (oniya-stream.js)
# Route: post "/api/chat", to: "chat#stream"
class ChatController < ApplicationController
  include ActionController::Live

  def stream
    response.headers["Content-Type"] = "text/event-stream"
    response.headers["Cache-Control"] = "no-cache"

    prompt = params[:prompt].presence || "Hello from Rails!"
    words = "Oniya + Rails streaming response for: #{prompt}".split(" ")

    words.each do |word|
      response.stream.write("event: token\ndata: #{{ text: "#{word} " }.to_json}\n\n")
      sleep 0.04
    end
    response.stream.write("event: done\ndata: {}\n\n")
  ensure
    response.stream.close
  end
end
