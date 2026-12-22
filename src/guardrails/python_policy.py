"""Compare Python syntax trees, never execute or import the proposed patch."""
import ast
from collections import Counter
import json
import re
import sys
from textwrap import dedent


RETRY = re.compile(r'pytest[-_]rerunfailures|--(?:reruns?|retries|retry)\b|'
                   r'\b(?:max[_-])?(?:reruns?|retries|retry)(?:[_-](?:count|attempts|delay))?[\'\"]?\s*[:=]', re.I)
WAIT = re.compile(r'(?:^|_)(?:time_?out|sleep)(?:_|$)', re.I)
KEY = re.compile(r'[\w.-]+')
WAIT_KEY = re.compile(r'timeout|sleep', re.I)
VALUE = re.compile(r'\s*[:=]\s*(\d+(?:\.\d+)?)')


def name(node):
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return name(node.value) + '.' + node.attr
    return ''


def assertions(fn):
    # Assertions inside a new nested helper do not replace the test's own assertions.
    pending = list(fn.body)
    lines = []
    while pending:
        node = pending.pop()
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            continue
        if isinstance(node, ast.Assert):
            lines.append(node.lineno)
        pending.extend(ast.iter_child_nodes(node))
    return lines


def tests(tree, context):
    """Compare functions individually: a new assert in a sibling is not compensation."""
    found = {}
    for scope in [tree, *(node for node in tree.body if isinstance(node, ast.ClassDef))]:
        prefix = getattr(scope, 'name', '')
        for fn in scope.body:
            if isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)) and fn.name.startswith('test'):
                key = (prefix, fn.name)
                if key in found:
                    raise ValueError('duplicate test')
                found[key] = fn
    # A normal three-line Git hunk can start inside a test, with its def on the @@ line.
    if not found and (not context or re.search(r'\bdef test', context)):
        found[None] = tree
    return found


def marker(target, decorator):
    if target in ('pytest.mark.flaky', 'mark.flaky') or (decorator and target in ('flaky', 'flaky.flaky')):
        return 'flaky'
    if target in ('pytest.mark.skip', 'pytest.mark.skipif', 'pytest.mark.xfail',
                  'pytest.skip', 'pytest.xfail', 'mark.skip', 'mark.skipif', 'mark.xfail'):
        return target.split('.')[-1]
    return None


def markers(tree, added, locations):
    aliases = {}
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            prefix = (node.module or '') + '.' if isinstance(node, ast.ImportFrom) else ''
            for item in node.names:
                aliases[item.asname or item.name] = prefix + item.name
    decorators = {item.func if isinstance(item, ast.Call) else item
                  for node in ast.walk(tree) for item in getattr(node, 'decorator_list', [])}
    result = Counter()
    for node in ast.walk(tree):
        if not isinstance(node, (ast.Attribute, ast.Name)):
            continue
        base, dot, rest = name(node).partition('.')
        target = aliases.get(base, base) + dot + rest
        rule = marker(target, node in decorators)
        if rule:
            result[rule] += 1
            if node.lineno in added:
                locations.setdefault(rule, node.lineno)
    return result


def wait_value(node):
    if isinstance(node, ast.Call) and node.args and name(node.func).split('.')[-1] in ('sleep', 'timeout'):
        return node.args[0]
    if isinstance(node, ast.keyword) and WAIT.search(node.arg or ''):
        return node.value
    if isinstance(node, ast.Assign) and WAIT.search(name(node.targets[0]).split('.')[-1]):
        return node.value
    if isinstance(node, ast.AnnAssign) and WAIT.search(name(node.target).split('.')[-1]):
        return node.value
    return None


def normalized(tree):
    waits = []
    for node in ast.walk(tree):
        value = wait_value(node)
        if isinstance(value, ast.Constant) and type(value.value) in (int, float):
            waits.append((value.value, value.lineno))
            value.value = 0
    return ast.dump(tree), waits


def config(lines):
    waits = []

    code = [line.split('#', 1)[0].strip() for line in lines]
    numbers = [i for i, line in enumerate(code, 1) if line]
    text = '\n'.join(filter(bool, code))
    # Visit each maximal key once; never retry its suffixes after a missing delimiter.
    parts = []
    start = 0
    row = 0
    for key in KEY.finditer(text):
        if not WAIT_KEY.search(key[0]):
            continue
        value = VALUE.match(text, key.end())
        if value:
            parts.append(text[start:value.start(1)])
            row += text.count('\n', start, value.start(1))
            waits.append((float(value[1]), numbers[row]))
            start = value.end()
    parts.append(text[start:])
    return ''.join(parts), waits


def python(hunk, locations):
    before, after = [ast.parse(dedent('\n'.join(hunk[key]))) for key in ('before', 'after')]
    old, new = [tests(tree, hunk['context']) for tree in (before, after)]
    removed = set(hunk['removed'])
    for key, fn in old.items():
        if key is not None and key not in new:
            locations.setdefault('test-removed', fn.lineno)
            continue
        lines = assertions(fn)
        if len(lines) > (len(assertions(new[key])) if key in new else 0):
            locations.setdefault('assertions-reduced', min(removed.intersection(lines), default=getattr(fn, 'lineno', None)))
    for rule in markers(after, set(hunk['added']), locations) - markers(before, set(), locations):
        locations.setdefault(rule, None)
    return normalized(before), normalized(after)


def compare(hunk, locations):
    for index in hunk['added']:
        line = hunk['after'][index - 1].strip()
        if not line.startswith(('#', ';')) and RETRY.search(line):
            locations.setdefault('reruns', index)
    if hunk['path'].endswith('.py'):
        old, new = python(hunk, locations)
    else:
        old, new = config(hunk['before']), config(hunk['after'])
    if old[0] != new[0] or len(old[1]) != len(new[1]):
        return 'other'
    changes = [(b - a, line) for (a, _), (b, line) in zip(old[1], new[1])]
    if any(change < 0 for change, _ in changes):
        return 'other'
    for change, line in changes:
        if change:
            locations['only-wait-increased'] = line
            return 'increase'
    return 'same'


def main():
    findings = []
    kinds = set()
    for hunk in json.load(sys.stdin):
        locations = {}
        try:
            kinds.add(compare(hunk, locations))
        except (SyntaxError, ValueError, RecursionError) as error:
            locations['unparseable-diff'] = getattr(error, 'lineno', None)
        for rule, line in locations.items():
            start = hunk['oldStart' if rule in ('test-removed', 'assertions-reduced') else 'start']
            finding = {'reason': rule, 'path': hunk['path']}
            if line:
                finding['line'] = start + line - 1
            findings.append(finding)
    if 'other' in kinds:
        findings = [item for item in findings if item['reason'] != 'only-wait-increased']
    print(json.dumps(sorted(findings, key=lambda item: item['reason'])))


if __name__ == '__main__':
    main()
