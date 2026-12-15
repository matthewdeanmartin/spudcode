"""One parameterized pytest assertion per completed public transcript."""
import json
import pytest

with open("transcripts.json", encoding="utf8") as stream:
    cases = json.load(stream)

@pytest.mark.parametrize("case", cases, ids=[str(i) for i in range(len(cases))])
def test_output(case):
    assert case["status"] == 0
    assert not case.get("error")
    assert not case["stderr"]
    actual = case["stdout"].replace("\r\n", "\n").removesuffix("\n")
    assert actual == case["expected"]
