"""Keep detect-test-pollution's subprocesses on the same files and pytest options."""
import json
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

import detect_test_pollution as pollution

# 1.2.0 computes a cwd-relative path from rootdir-relative IDs. Use only the
# selected files, not an unrelated directory or the entire Trinity unit suite.
options, files, limits = json.loads(sys.argv[1])
pollution.PYTEST_OPTIONS += tuple(options)
run_pytest = pollution._run_pytest
scratch = os.environ['TMPDIR']


def wait_for_capacity():
    delay = 1
    while True:
        info = Path('/proc/meminfo').read_text()
        memory = int(info.split('MemAvailable:')[1].split()[0]) * 1024
        if shutil.disk_usage(scratch).free < limits['diskBytes']:
            print('nightjar: waiting for free disk', flush=True)
        elif memory < limits['memoryBytes']:
            print('nightjar: waiting for available memory', flush=True)
        else:
            return
        time.sleep(delay)
        delay = min(2 * delay, 60)


def isolated_pytest(_common_path, *args):
    # Each bisection probe gets fresh directories too. It inherits the outer
    # supervisor's kill group and hard deadline; pollution still owns bisection.
    wait_for_capacity()
    previous = os.environ['HOME']
    with tempfile.TemporaryDirectory(dir=scratch) as home, tempfile.TemporaryDirectory(dir=scratch) as tmp:
        os.environ.update(HOME=home, TMPDIR=tmp)
        try:
            run_pytest(*files, *args)
        finally:
            os.environ.update(HOME=previous, TMPDIR=scratch)


pollution._run_pytest = isolated_pytest
sys.exit(pollution.main(sys.argv[2:]))
