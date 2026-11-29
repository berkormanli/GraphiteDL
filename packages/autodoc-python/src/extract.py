"""Extract class metadata from a Python file as JSON for the Graphite autodoc plugin."""
import ast
import json
import sys


def visibility(name):
    if name.startswith("__") and name.endswith("__"):
        return "+"  # dunder methods are public protocol
    if name.startswith("__"):
        return "-"  # name-mangled: private
    if name.startswith("_"):
        return "#"  # conventionally protected
    return "+"


def annotation(node):
    return ast.unparse(node) if node is not None else None


def method_info(item):
    args = item.args
    params = []
    positional = args.posonlyargs + args.args
    for i, arg in enumerate(positional):
        if i == 0 and arg.arg in ("self", "cls"):
            continue
        ann = annotation(arg.annotation)
        params.append(f"{arg.arg}: {ann}" if ann else arg.arg)
    if args.vararg:
        params.append("*" + args.vararg.arg)
    for arg in args.kwonlyargs:
        ann = annotation(arg.annotation)
        params.append(f"{arg.arg}: {ann}" if ann else arg.arg)
    if args.kwarg:
        params.append("**" + args.kwarg.arg)

    decorators = [ast.unparse(d) for d in item.decorator_list]
    return {
        "name": item.name,
        "visibility": visibility(item.name),
        "parameters": ", ".join(params),
        "returns": annotation(item.returns),
        "static": "staticmethod" in decorators,
        "classmethod": "classmethod" in decorators,
        "property": "property" in decorators,
        "async": isinstance(item, ast.AsyncFunctionDef),
        "doc": ast.get_docstring(item),
        "line": item.lineno,
    }


def class_info(node):
    info = {
        "name": node.name,
        "bases": [ast.unparse(b) for b in node.bases],
        "doc": ast.get_docstring(node),
        "methods": [],
        "fields": [],
        "line": node.lineno,
    }
    seen = set()

    def add_field(name, type_, line):
        if name in seen:
            return
        seen.add(name)
        info["fields"].append({"name": name, "visibility": visibility(name), "type": type_, "line": line})

    for item in node.body:
        if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
            m = method_info(item)
            if m["property"]:
                add_field(item.name, m["returns"], item.lineno)
            else:
                info["methods"].append(m)
            # Instance attributes assigned in __init__
            if item.name == "__init__":
                arg_types = {a.arg: annotation(a.annotation) for a in item.args.args}
                for stmt in ast.walk(item):
                    targets = []
                    if isinstance(stmt, ast.Assign):
                        targets = [(t, None) for t in stmt.targets]
                        value = stmt.value
                    elif isinstance(stmt, ast.AnnAssign):
                        targets = [(stmt.target, annotation(stmt.annotation))]
                        value = stmt.value
                    for target, ann in targets:
                        if (isinstance(target, ast.Attribute) and isinstance(target.value, ast.Name)
                                and target.value.id == "self"):
                            type_ = ann
                            if type_ is None and isinstance(value, ast.Name):
                                type_ = arg_types.get(value.id)
                            add_field(target.attr, type_, stmt.lineno)
        elif isinstance(item, ast.AnnAssign) and isinstance(item.target, ast.Name):
            add_field(item.target.id, annotation(item.annotation), item.lineno)
        elif isinstance(item, ast.Assign):
            for target in item.targets:
                if isinstance(target, ast.Name):
                    add_field(target.id, None, item.lineno)
    return info


def extract_metadata(file_path):
    with open(file_path, "r", encoding="utf-8") as f:
        tree = ast.parse(f.read(), filename=file_path)
    classes = [class_info(node) for node in ast.walk(tree) if isinstance(node, ast.ClassDef)]
    return sorted(classes, key=lambda c: c["line"])


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python extract.py <file_path>", file=sys.stderr)
        sys.exit(1)
    print(json.dumps([c for path in sys.argv[1:] for c in extract_metadata(path)], indent=2))
