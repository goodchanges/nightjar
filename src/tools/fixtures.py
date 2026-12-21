"""Select pytest fixture definitions from Git blobs. Never load a target module or plugin."""
import ast
import json
import sys
from collections import defaultdict


FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)


def imports(scope):
    for node in scope.body:
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            for alias in node.names:
                yield alias.asname or alias.name.split('.')[0], node


def literal(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    return None


def keyword(call, key):
    return next((item.value for item in getattr(call, 'keywords', []) if item.arg == key), None)


def decorator_name(node, names):
    expression = node.func if isinstance(node, ast.Call) else node
    head, dot, tail = ast.unparse(expression).partition('.')
    return names.get(head, head) + dot + tail


def definitions(scope, aliases):
    for fn in scope.body:
        if not isinstance(fn, FUNCTIONS):
            continue
        for dec in fn.decorator_list:
            if decorator_name(dec, aliases) not in ('fixture', 'pytest.fixture', 'pytest_asyncio.fixture'):
                continue
            auto = keyword(dec, 'autouse')
            yield literal(keyword(dec, 'name')) or fn.name, fn, isinstance(auto, ast.Constant) and auto.value is True


def marks(scope):
    yield from getattr(scope, 'decorator_list', [])
    for stmt in scope.body:
        if isinstance(stmt, ast.Assign) and any(isinstance(t, ast.Name) and t.id == 'pytestmark' for t in stmt.targets):
            yield from ast.walk(stmt.value)


def parameters(mark):
    first = mark.args[0] if mark.args else keyword(mark, 'argnames')
    if isinstance(first, (ast.Tuple, ast.List)):
        return {literal(item) for item in first.elts}
    return {part.strip() for part in (literal(first) or '').split(',')}


def direct(mark):
    indirect = keyword(mark, 'indirect')
    if isinstance(indirect, ast.Constant) and indirect.value is True:
        return set()
    if isinstance(indirect, (ast.List, ast.Tuple)):
        return parameters(mark) - {literal(item) for item in indirect.elts}
    return parameters(mark)


def arguments(fn):
    args = fn.args
    required = len(args.args) - len(args.defaults)
    names = {item.arg for item in args.args[:required]}
    names.update(item.arg for item, default in zip(args.kwonlyargs, args.kw_defaults) if default is None)
    for node in ast.walk(fn):
        if isinstance(node, ast.Call) and node.args and isinstance(node.func, ast.Attribute):
            if node.func.attr == 'getfixturevalue' and literal(node.args[0]):
                names.add(literal(node.args[0]))
    return names - {'self', 'cls'}


def scopes(module, test_id):
    yield module
    for name in test_id.split('[', 1)[0].split('::')[1:]:
        match = next((node for node in module.body if getattr(node, 'name', None) == name), None)
        if not isinstance(match, (*FUNCTIONS, ast.ClassDef)):
            return
        yield match
        module = match


def dependencies(test_scopes, aliases):
    requested, ignored = set(), set()
    for scope in test_scopes:
        if isinstance(scope, FUNCTIONS):
            requested.update(arguments(scope))
        for mark in marks(scope):
            if not isinstance(mark, ast.Call):
                continue
            name = decorator_name(mark, aliases)
            if name.endswith('.usefixtures') or name == 'usefixtures':
                requested.update(filter(None, map(literal, mark.args)))
            elif name.endswith('.parametrize') or name == 'parametrize':
                ignored.update(direct(mark))
    return requested - ignored


def aliases(module):
    return {alias.asname or alias.name: alias.name for _, stmt in imports(module) for alias in stmt.names}


def select(test, modules, selected):
    module = modules[test['file']]
    local = list(scopes(module, test['id']))
    paths = [(None, scope, aliases(module)) for scope in reversed(local) if not isinstance(scope, FUNCTIONS)]
    paths.extend((path, modules[path], aliases(modules[path])) for path in test['parents'])
    requested = dependencies(local, aliases(module))
    providers = defaultdict(list)
    for path, scope, names in paths:
        for name, fn, auto in definitions(scope, names):
            providers[name].append((path, fn))
            if auto:
                requested.add(name)
    resolve(providers, requested, selected)


def resolve(providers, requested, selected):
    # A fixture overriding one of the same name can request its parent definition.
    pending = [(name, 0) for name in requested]
    seen = set()
    while pending:
        name, index = pending.pop()
        if (name, index) in seen or index >= len(providers[name]):
            continue
        seen.add((name, index))
        path, fn = providers[name][index]
        if path:
            selected[path].add(fn)
        pending.extend((arg, index + 1 if arg == name else 0) for arg in arguments(fn))


def extract(source, module, functions):
    used = {node.id for fn in functions for node in ast.walk(fn) if isinstance(node, ast.Name)}
    needed = {stmt for key, stmt in imports(module) if key in used or key == '*'}
    parts = [ast.unparse(stmt) for stmt in module.body if stmt in needed]
    lines = source.splitlines()
    for fn in sorted(functions, key=lambda item: item.lineno):
        start = min(dec.lineno for dec in fn.decorator_list) - 1
        parts.append('\n'.join(lines[start:fn.end_lineno]))
    return '\n\n'.join(parts)


def main():
    data = json.load(sys.stdin)
    sources = data['sources']
    modules = {path: ast.parse(source) for path, source in sources.items()}
    selected = defaultdict(set)
    for test in data['tests']:
        select(test, modules, selected)
    result = {path: extract(sources[path], modules[path], fns) for path, fns in selected.items()}
    print(json.dumps(result))


if __name__ == '__main__':
    main()
