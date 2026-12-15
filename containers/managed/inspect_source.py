"""Static checks only. Never import a submitted file."""
import ast
import json
import sys

job = json.load(sys.stdin)
source = job["source"]
report = {}
try:
    tree = ast.parse(source)
    compile(tree, job["filename"], "exec")
except (SyntaxError, ValueError, RecursionError) as exc:
    print(json.dumps({"diagnostic": str(exc)[:400]}))
    sys.exit()

# Flag input tuple collisions inside one lexical scope, never reject on a hint.
def inspect_scope(scope):
    nodes = []
    def visit(parent):
        for n in ast.iter_child_nodes(parent):
            if not isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)):
                nodes.append(n)
                visit(n)
    visit(scope)
    writes = {}
    for node in sorted(nodes, key=lambda n: getattr(n, "lineno", 0)):
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if not isinstance(target, (ast.Tuple, ast.List)):
                    continue
                names = tuple(t.id for t in target.elts if isinstance(t, ast.Name))
                for name in names:
                    if name in writes and writes[name][1] != names:
                        writes[name] = (node.lineno, names, writes[name][0])
                    else:
                        writes[name] = (node.lineno, names, None)
        if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load) and node.id in writes:
            line, _, previous = writes[node.id]
            if previous and node.lineno > line:
                return dict(name=node.id, first=previous, overwritten=line, read=node.lineno)

for scope in ast.walk(tree):
    if isinstance(scope, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef)):
        try:
            hint = inspect_scope(scope)
        except RecursionError:
            break
        if hint:
            report["binding"] = hint
            break

symbol = job.get("symbol")
if symbol:
    def function(module):
        matches = [n for n in module.body if isinstance(n, ast.FunctionDef) and n.name == symbol]
        if len(matches) == 1 and not matches[0].decorator_list:
            return matches[0]

    original = function(tree)
    if original:
        report["span"] = [original.lineno, original.end_lineno]
    if "replacement" in job:
        replacement = job["replacement"]
        try:
            candidate = ast.parse(replacement)
            new = function(candidate)
            if not original or not new or len(candidate.body) != 1:
                raise ValueError()
            def signature(n):
                return ast.dump(n.args), ast.dump(n.returns) if n.returns else None
            if signature(original) != signature(new):
                raise ValueError()
            lines = source.splitlines(keepends=True)
            lines[original.lineno-1:original.end_lineno] = [replacement.rstrip()+"\n"]
            result = "".join(lines)
            compile(result, job["filename"], "exec")
            report["assembled"] = result
        except (SyntaxError, ValueError, RecursionError):
            report["invalid"] = True
print(json.dumps(report))
