"""An optional barrier in the disposable copy, independent of Nightjar's ledger."""
import json
import os
import tempfile
import time
from pathlib import Path


def pytest_sessionstart(session):
    probes = Path.cwd() / 'probes'
    if probes.is_dir():
        with (probes / 'paths').open('a') as stream:
            stream.write(json.dumps([str(Path.home()), tempfile.gettempdir()]) + '\n')
    control = Path.cwd() / 'barrier'
    seed = session.config.getoption('randomly_seed', default=None)
    if seed is None:
        control = control / 'solo'
    if not control.is_dir():
        return
    attempt = dict(seed=seed, pid=os.getpid(), pgid=os.getpgrp(), home=os.environ['HOME'], tmp=os.environ['TMPDIR'])
    with (control / 'attempts').open('a') as stream:
        stream.write(json.dumps(attempt) + '\n')
    # Solo attempts are sequential for this one victim. Count launches outside
    # SQLite so that a repeated process cannot hide behind an idempotent insert.
    key = seed if seed is not None else len((control / 'attempts').read_text().splitlines())
    deadline = time.monotonic() + 40
    while not (control / 'release').exists() and not (control / str(key)).exists():
        if time.monotonic() > deadline:
            raise RuntimeError('Nightjar test did not release the barrier')
        time.sleep(0.02)
