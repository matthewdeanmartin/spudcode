"""Run CLI invocations in the disposable Docker worker, never on the host."""
import json
import subprocess
import sys
from pathlib import Path

root = Path.cwd()
plan = json.load(sys.stdin)
work = root / "invocation"
work.mkdir()
for name, body in plan["files"].items():
    (work / name).write_text(body, encoding="utf-8")

rows = []
for step in plan["steps"]:
    if "repeatOf" in step and rows[step["repeatOf"]]["code"] is None:
        rows.append(dict(code=None, out="", err="earlier sample timed out"))
        continue
    if "--load" in step["args"]:
        other = root / "reopen"
        other.mkdir(exist_ok=True)
        for name, body in plan["files"].items():
            (other / name).write_text(body, encoding="utf-8")
        work = other
    try:
        result = subprocess.run(
            [*plan["command"], *step["args"]],
            cwd=work,
            input=step.get("stdin", ""),
            capture_output=True,
            text=True,
            timeout=1.5,
        )
        rows.append(dict(code=result.returncode, out=result.stdout[:360], truncated=len(result.stdout)>360,
                         err=result.stderr[-250:], bookmark=(root / 'bookmarks.json').is_file()))
    except (subprocess.TimeoutExpired, UnicodeError):
        rows.append(dict(code=None, out="", err="timeout or invalid encoding"))
print(json.dumps(rows, ensure_ascii=False))
