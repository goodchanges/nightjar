import json
import os
import subprocess
import sys
import time
from pathlib import Path

child = subprocess.Popen(['/bin/sleep', '60'])
print(json.dumps([os.getpid(), child.pid, os.getpgrp(), dict(os.environ)]), flush=True)
if len(sys.argv) == 2:
    Path(sys.argv[1]).touch()
time.sleep(60)
