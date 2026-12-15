from flask import Flask


def create_app():
    app = Flask(__name__)

    @app.get("/hello/<name>")
    def hello(name):
        return {"message": f"Hello, {name}!"}

    return app
