from app import create_app


def test_app_starts():
    assert create_app().test_client()
