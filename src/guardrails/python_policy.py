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


def assertion_count(fn):
    # Assertions inside a new nested helper do not replace the test's own assertions.
    pending = list(fn.body)
    count = 0
    while pending:
        node = pending.pop()
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            continue
        count += isinstance(node, ast.Assert)
        pending.extend(ast.iter_child_nodes(node))
    return count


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
                found[key] = assertion_count(fn)
    # A normal three-line Git hunk can start inside a test, with its def on the @@ line.
    if not found and (not context or re.search(r'\bdef test', context)):
        found[None] = assertion_count(tree)
    return found


def marker(target, decorator):
    if target in ('pytest.mark.flaky', 'mark.flaky') or (decorator and target in ('flaky', 'flaky.flaky')):
        return 'flaky'
    if target in ('pytest.mark.skip', 'pytest.mark.skipif', 'pytest.mark.xfail',
                  'pytest.skip', 'pytest.xfail', 'mark.skip', 'mark.skipif', 'mark.xfail'):
        return target.split('.')[-1]
    return None


def markers(tree, added, reasons):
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
                reasons.add(rule)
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
            waits.append(value.value)
            value.value = 0
    return ast.dump(tree), waits


def config(lines):
    waits = []

    code = [line.split('#', 1)[0].strip() for line in lines]
    text = '\n'.join(filter(bool, code))
    # Visit each maximal key once; never retry its suffixes after a missing delimiter.
    parts = []
    start = 0
    for key in KEY.finditer(text):
        if not WAIT_KEY.search(key[0]):
            continue
        value = VALUE.match(text, key.end())
        if value:
            parts.append(text[start:value.start(1)])
            waits.append(float(value[1]))
            start = value.end()
    parts.append(text[start:])
    return ''.join(parts), waits


def python(hunk, reasons):
    before, after = [ast.parse(dedent('\n'.join(hunk[key]))) for key in ('before', 'after')]
    old, new = [tests(tree, hunk['context']) for tree in (before, after)]
    for key, count in old.items():
        if key is not None and key not in new:
            reasons.add('test-removed')
        elif count > new.get(key, 0):
            reasons.add('assertions-reduced')
    reasons.update(markers(after, set(hunk['added']), reasons) - markers(before, set(), reasons))
    return normalized(before), normalized(after)


def compare(hunk, reasons):
    for index in hunk['added']:
        line = hunk['after'][index - 1].strip()
        if not line.startswith(('#', ';')) and RETRY.search(line):
            reasons.add('reruns')
    if hunk['path'].endswith('.py'):
        old, new = python(hunk, reasons)
    else:
        old, new = config(hunk['before']), config(hunk['after'])
    if old[0] != new[0] or len(old[1]) != len(new[1]):
        return 'other'
    changes = [b - a for a, b in zip(old[1], new[1])]
    if any(change < 0 for change in changes):
        return 'other'
    return 'increase' if any(changes) else 'same'


def main():
    reasons = set()
    kinds = set()
    for hunk in json.load(sys.stdin):
        try:
            kinds.add(compare(hunk, reasons))
        except (SyntaxError, ValueError, RecursionError):
            reasons.add('unparseable-diff')
    if 'increase' in kinds and 'other' not in kinds:
        reasons.add('only-wait-increased')
    print(json.dumps(sorted(reasons)))


if __name__ == '__main__':
    main()
