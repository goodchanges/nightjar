"""Keep detect-test-pollution's subprocesses on the same files and pytest options."""
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

from group import check_private, require, validated_job

import detect_test_pollution as pollution

job = validated_job()
require(job.order, 'expected a polluter job')
scratch = job.workspace
# Also constrain detect-test-pollution's own temporary files, independently of the environment.
tempfile.tempdir = str(scratch / 'tmp')
# 1.2.0 computes a cwd-relative path from rootdir-relative IDs. Use only the
# selected files, not an unrelated directory or the entire Trinity unit suite.
pollution.PYTEST_OPTIONS += tuple(job.flags)
run_pytest = pollution._run_pytest


def wait_for_capacity():
    delay = 1
    while True:
        info = Path('/proc/meminfo').read_text()
        memory = int(info.split('MemAvailable:')[1].split()[0]) * 1024
        if shutil.disk_usage(scratch).free < 10 * 1024**3:
            print('nightjar: waiting for free disk', flush=True)
        elif memory < 1.5 * 1024**3:
            print('nightjar: waiting for available memory', flush=True)
        else:
            return
        time.sleep(delay)
        delay = min(2 * delay, 60)


def isolated_pytest(_common_path, *args):
    # Each bisection probe gets fresh directories too. It inherits the outer
    # supervisor's kill group and hard deadline; pollution still owns bisection.
    wait_for_capacity()
    check_private(scratch)
    with tempfile.TemporaryDirectory(dir=scratch) as home, tempfile.TemporaryDirectory(dir=scratch) as tmp:
        os.environ.update(HOME=home, TMPDIR=tmp)
        try:
            run_pytest(*job.files, *args)
        finally:
            os.environ.update(HOME=str(scratch / 'home'), TMPDIR=str(scratch / 'tmp'))


order_file = scratch / 'order.txt'
with order_file.open('x', encoding='utf-8') as stream:
    stream.writelines(nodeid + '\n' for nodeid in job.order)
os.chdir(job.cwd)
pollution._run_pytest = isolated_pytest
sys.exit(pollution.main(['--failing-test', job.order[-1], '--testids-file', str(order_file)]))
