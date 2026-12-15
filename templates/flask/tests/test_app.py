from app import create_app


def test_hello():
    client = create_app().test_client()
    assert client.get("/hello/Ada").json == {"message": "Hello, Ada!"}
