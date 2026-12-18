"""Linux execFile supervisor: tie the whole private session to Node's stdin pipe."""
import os
import select
import signal
import subprocess
import sys


def stop():
    os.killpg(os.getpgrp(), signal.SIGKILL)


os.setsid()
# A closed pipe means Nightjar died, even if it was killed before this script ran.
if select.select([0], [], [], 0)[0]:
    stop()
keys = ('PATH', 'HOME', 'TMPDIR', 'LANG', 'PYTHONDONTWRITEBYTECODE')
child = subprocess.Popen([sys.executable, *sys.argv[1:]], stdin=subprocess.DEVNULL,
                         env={key: os.environ[key] for key in keys})
while child.poll() is None:
    if select.select([0], [], [], 0.05)[0]:
        stop()
# Node also kills any remaining group members as soon as this leader exits.
sys.exit(child.returncode if child.returncode >= 0 else 128 - child.returncode)
