import sys
from main import main


def test_cli(monkeypatch, capsys):
    monkeypatch.setattr(sys, "argv", ["main.py", "Ada"])
    main()
    assert capsys.readouterr().out == "Hello, Ada!\n"
