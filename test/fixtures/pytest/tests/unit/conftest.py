"""An optional barrier in the disposable copy, independent of Nightjar's ledger."""
import json
import os
import time
from pathlib import Path


def pytest_sessionstart(session):
    control = Path.cwd() / 'barrier'
    seed = session.config.getoption('randomly_seed', default=None)
    if not control.is_dir() or seed is None:
        return
    attempt = dict(seed=seed, pid=os.getpid(), pgid=os.getpgrp(), home=os.environ['HOME'], tmp=os.environ['TMPDIR'])
    with (control / 'attempts').open('a') as stream:
        stream.write(json.dumps(attempt) + '\n')
    deadline = time.monotonic() + 40
    while not (control / 'release').exists() and not (control / str(seed)).exists():
        if time.monotonic() > deadline:
            raise RuntimeError('Nightjar test did not release the barrier')
        time.sleep(0.02)
