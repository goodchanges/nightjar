"""Vary fresh-process outcomes deterministically in the disposable copy only."""
from pathlib import Path


def test_mixed_alone():
    counter = Path.cwd() / 'barrier' / 'counter'
    if not counter.parent.exists():
        raise RuntimeError('run in the disposable Nightjar fixture workspace')
    attempt = int(counter.read_text()) + 1 if counter.exists() else 1
    counter.write_text(str(attempt))
    assert attempt % 2 == 1
