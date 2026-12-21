"""Run only Nightjar's pytest jobs in a session tied to the parent's stdin pipe."""
import json
import os
import re
import select
import signal
import stat
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path


class InvalidJob(ValueError):
    """Safe diagnostic, never include request data."""


def require(condition, message):
    if not condition:
        raise InvalidJob(message)


def check_private(path):
    info = path.lstat()
    require(stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid()
            and stat.S_IMODE(info.st_mode) == 0o700 and path == path.resolve(strict=True),
            'expected a private directory owned by the current user with mode 0700')


def read_object(path, fields):
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid()
            and stat.S_IMODE(info.st_mode) == 0o600, 'expected a private request file')
    data = json.loads(path.read_text(encoding='utf-8'))
    require(isinstance(data, dict) and data.keys() == fields, 'unexpected request fields')
    return data


def options(args):
    # Rebuild from constants. In particular no plugin, ini or addopts override is caller-defined.
    require(isinstance(args, list), 'invalid pytest options')
    selected = []
    for allowed in (['-m', 'not slow'], ['--timeout=300'], ['-p', 'no:cacheprovider'],
                    ['-o', 'tmp_path_retention_policy=none']):
        if args[:len(allowed)] == allowed:
            selected.extend(allowed)
            args = args[len(allowed):]
    require(args == ['-o', 'addopts='], 'unsupported pytest flag or value')
    return [*selected, '-o', 'addopts=']


def check_filename(name):
    require(isinstance(name, str) and name.endswith('.py')
            and all(re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9_.-]*', part) for part in name.split('/')),
            'invalid relative Python test filename')


def configured_files(cwd, files):
    require(isinstance(files, list) and files, 'empty file selection')
    for name in files:
        check_filename(name)
        path = cwd / name
        require(path.is_file() and path.resolve(strict=True) == path, 'expected a regular test file under the workdir')
    require(len(files) == len(set(files)), 'duplicate test files')
    return files


def selector(nodeid, files, cwd):
    require(isinstance(nodeid, str) and nodeid.isprintable(), 'invalid node ID')
    name, _, test = nodeid.partition('::')
    check_filename(name)
    # Pytest's rootdir can be below (Trinity's unit/) or above the launch directory.
    suffix = Path(name).parts
    matches = [path for path in files if (cwd / path).parts[-len(suffix):] == suffix]
    require(len(matches) == 1, 'node ID must match one configured file')
    names, bracket, _ = test.partition('[')
    require(all(part.isidentifier() for part in names.split('::')) and (not bracket or test.endswith(']')),
            'invalid pytest test name or parameter')
    return f'{matches[0]}::{test}'


def integer(value, lower, upper):
    require(isinstance(value, int) and not isinstance(value, bool) and lower <= value <= upper,
            'invalid seed or repeat count')
    return value


def repeated(test, count):
    if count == 1 or not test.endswith(']'):
        return [test]
    # pytest-repeat inserts its parameter inside existing brackets.
    require(count * (len(test) + 2) <= os.sysconf('SC_ARG_MAX'), 'repeat selection too large')
    return [f'{test[:-1]}-{i + 1}-{count}]' for i in range(count)]


@dataclass(frozen=True)
class Job:
    workspace: Path
    cwd: Path
    flags: list[str]
    files: list[str]
    order: tuple[str, ...] = ()


def selection(job, cwd, files, max_count):
    require(isinstance(job, dict), 'expected a pytest job')
    if job.keys() == {'seed'}:
        seed = integer(job['seed'], 0, 2**32 - 1)
        # Full suites must still run the victim when another module fails collection.
        return ['-p', 'randomly', f'--randomly-seed={seed}', '--continue-on-collection-errors'], files, ()
    if job.keys() == {'testId', 'count'}:
        count = integer(job['count'], 1, max_count)
        test = selector(job['testId'], files, cwd)
        return ['-p', 'no:randomly', f'--count={count}'], repeated(test, count), ()
    if job.keys() == {'pair'}:
        pair = job['pair']
        require(isinstance(pair, list) and len(pair) == 2, 'invalid direct pair')
        selected = [selector(nodeid, files, cwd) for nodeid in pair]
        require(selected[0] != selected[1], 'duplicate pair members')
        return ['-p', 'no:randomly', '--count=1'], selected, ()
    require(job.keys() == {'victim', 'order'}, 'unknown job or unexpected arguments')
    order = job['order']
    require(isinstance(order, list) and len(order) >= 2 and order[-1] == job['victim'], 'invalid victim prefix')
    selected = [selector(nodeid, files, cwd) for nodeid in order]
    require(len(set(selected)) == len(selected), 'duplicate node IDs')
    paths = [test.partition('::')[0] for test in selected]
    return [], list(dict.fromkeys(paths)), tuple(order)


def load_job():
    require(len(sys.argv) == 1, 'command-line arguments are not allowed')
    workspace = Path.cwd()
    check_private(workspace)
    require(re.fullmatch(rf'nightjar-{os.getuid()}-[0-9a-f]{{64}}-[A-Za-z0-9]{{6}}', workspace.name),
            'not a Nightjar run workspace')
    check_private(workspace / 'home')
    check_private(workspace / 'tmp')
    request = read_object(workspace / 'request.json', {'workspace', 'job'})
    require(request['workspace'] == str(workspace), 'workspace does not match the private run directory')
    policy = read_object(workspace / 'target.json', {'cwd', 'files', 'args', 'maxCount'})
    cwd = Path(policy['cwd'])
    require(cwd.is_absolute() and cwd.is_dir() and cwd.resolve(strict=True) == cwd, 'invalid target workdir')
    files = configured_files(cwd, policy['files'])
    max_count = integer(policy['maxCount'], 1, 2**53 - 1)
    flags, selected, order = selection(request['job'], cwd, files, max_count)
    for name in ('junit.xml', 'report.jsonl', 'order.txt'):
        path = workspace / name
        require(not path.is_symlink() and not path.exists(), 'output must be new and private')
    return Job(workspace, cwd, options(policy['args']) + flags, selected, order)


def validated_job():
    try:
        return load_job()
    except InvalidJob as error:
        print(f'Nightjar refused request: {error}', file=sys.stderr)
    except (OSError, ValueError, TypeError, RecursionError):
        print('Nightjar refused request: malformed or inaccessible job', file=sys.stderr)
    sys.exit(os.EX_USAGE)


def launch(job):
    env = {'PATH': f'{Path(sys.executable).parent}:/usr/bin:/bin', 'LANG': 'C.UTF-8',
           'HOME': str(job.workspace / 'home'), 'TMPDIR': str(job.workspace / 'tmp'),
           'PYTHONDONTWRITEBYTECODE': '1'}
    if job.order:
        # The adapter reads and revalidates the same private request, never CLI arguments.
        return subprocess.Popen([sys.executable, '-u', str(Path(__file__).with_name('pollution.py'))],
                                stdin=subprocess.DEVNULL, stderr=subprocess.STDOUT, env=env)
    return subprocess.Popen([sys.executable, '-m', 'pytest', *job.flags,
                             f'--junitxml={job.workspace / "junit.xml"}',
                             f'--report-log={job.workspace / "report.jsonl"}', '--', *job.files],
                            cwd=job.cwd, stdin=subprocess.DEVNULL, env=env)


def stop_if_orphaned(timeout):
    if select.select([0], [], [], timeout)[0]:
        os.killpg(os.getpgrp(), signal.SIGKILL)


def main():
    os.setsid()
    job = validated_job()
    # EOF also covers a parent killed before this supervisor began running.
    stop_if_orphaned(0)
    child = launch(job)
    while child.poll() is None:
        stop_if_orphaned(0.05)
    # Node kills any remaining group members as soon as this leader exits.
    return child.returncode if child.returncode >= 0 else 128 - child.returncode


if __name__ == '__main__':
    sys.exit(main())
