# Running one night as a Linux user service

Use this instead of a foreground writer, not in addition to one. Finish the [setup](../README.md)
first. The template does not schedule a night or start one at login. It restarts a failed process
with the **same night ID**. Keep the checkout, pinned target, configuration and `state/` intact.

**WSL is not an always-on host.** WSL stops running work when Windows sleeps and can shut down
when no WSL window is open. Keep a WSL window open, prevent Windows sleep and check that systemd
is running. **Lingering is off by default.** Check `loginctl show-user "$USER" -p Linger`.
Without lingering, logging out can stop the user manager. Arrange lingering with the host
administrator if needed; it does not keep Windows awake or guarantee that WSL stays up.
Use an always-on Linux host if those conditions cannot be maintained.

## Install (does not start a night)

From `~/nightjar`, as the same Linux user who configured Tirion, Python and GitHub:

```sh
mkdir -p ~/.config/systemd/user
install -m 0644 docs/nightjar.service ~/.config/systemd/user/nightjar@.service
systemd-analyze --user verify ~/.config/systemd/user/nightjar@.service
systemctl --user daemon-reload
env PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin" /usr/bin/which tirion node git gh
```

If needed, adjust `WorkingDirectory` and `PATH` in the installed template and reload. No interactive
shell profile runs. Check Node's version and the configured `tirionPath`, absolute Python path and
GitHub tools (`/usr/bin/git`, `/usr/bin/gh`). The CLI reads `.env` from the working directory;
variables already set in the manager, including empty values, win. Keep `.env` private (mode 0600),
not in the unit. Do not expect shell exports to follow you into the service. Check the selected
files, clean base, fork, credentials, budgets, timezone and patrol cutoff **before** starting.

## Start and observe

```sh
night=$(date -u +%Y%m%d-%H%M%S)    # save this ID; use a fresh one per new night
unit="nightjar@$night.service"
systemctl --user start "$unit"
systemctl --user status "$unit" --no-pager
journalctl --user -u "$unit" -f    # Ctrl-C leaves the service running
npm start -- status "$night"
```

`start` confirms execution, not successful preflight. The journal includes startup errors even
before a ledger exists. A failure schedules a restart after 30 seconds; five starts in ten minutes
can exhaust the start limit. This prevents an endless startup loop, not every possible outage.
On success the unit becomes inactive. Check the final journal, `runs/<nightId>/morning-report.md`
and `npm start -- verify-log "$night"`. No automatic recovery from machine shutdown is promised.

## Stop or rehearse (never during the official run)

`systemctl --user stop "$unit"` requests a clean shutdown and suppresses automatic restart.
Use `systemctl --user start "$unit"` again with the same ID to resume an interrupted practice night.
For a crash drill on a separate disposable instance, wait for a completed iteration and another
in flight, then `systemctl --user kill --kill-whom=main --signal=SIGKILL "$unit"`. Do **not**
start a second process. Watch the journal for the restart, compare `npm start -- status "$night"`
with the earlier progress and check the retried and completed IDs in `run.jsonl` after recovery.
Never kill, answer prompts for, or manually restart the official unattended night.
