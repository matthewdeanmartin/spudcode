"""Small structured event stream for pytest, including ordinary test modules."""
import json
import pytest

comparisons = {}
active = None

def pytest_runtest_setup(item):
    global active
    active = item.nodeid

def pytest_assertrepr_compare(op, left, right):
    if op == "==" and active:
        comparisons[active] = dict(actual=repr(left)[:512], expected=repr(right)[:512])

@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    result = (yield).get_result()
    if result.when != "call" and result.passed:
        return
    data = dict(test=item.name[:160], outcome=result.outcome)
    if result.failed:
        data.update(comparisons.get(item.nodeid, {}))
        if call.excinfo:
            data["exception"] = call.excinfo.typename
            tb = call.excinfo.traceback[-1]
            data["line"] = tb.lineno + 1
            data["file"] = tb.path.name
    with open("events.jsonl", "a", encoding="utf8") as out:
        out.write(json.dumps(data)+"\n")
