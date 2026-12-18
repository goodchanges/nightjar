"""Only run from the disposable process-group test project."""
import json
import os
import subprocess
import time
from pathlib import Path


def test_group_probe():
    # Observe exec's original environment, before pytest adds its own variables.
    original = Path('/proc/self/environ').read_bytes().decode().rstrip('\0').split('\0')
    env = dict(entry.split('=', 1) for entry in original)
    assert set(env) == {'PATH', 'LANG', 'HOME', 'TMPDIR', 'PYTHONDONTWRITEBYTECODE'}
    with subprocess.Popen(['/bin/sleep', '60']) as child:
        data = [os.getpid(), child.pid, os.getpgrp(), env]
        Path('ready.tmp').write_text(json.dumps(data))
        Path('ready.tmp').rename('ready.json')
        time.sleep(60)
