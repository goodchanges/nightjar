# Verification failures

`20261222-153440`

    replay · 16134f978207 · seed 1515303361
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 234.91s (0:03:54) ======

    replay · 16134f978207 · seed 3711438588
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 204.24s (0:03:24) ======

    replay · 16134f978207 · seed 2003876948
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 225.87s (0:03:45) ======

    replay · 16134f978207 · seed 1777509845
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 229.60s (0:03:49) ======

    replay · 16134f978207 · seed 886827469
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 205.82s (0:03:25) ======

    replay · 16134f978207 · seed 4192889209
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 211.60s (0:03:31) ======

    replay · 16134f978207 · seed 113921331
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 224.35s (0:03:44) ======

    replay · 16134f978207 · seed 2458998479
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 201.75s (0:03:21) ======

    replay · 16134f978207 · seed 3790287808
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 234.75s (0:03:54) ======

    replay · 16134f978207 · seed 259722917
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 251.50s (0:04:11) ======

    replay · 16134f978207 · seed 3816781695
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 250.66s (0:04:10) ======

    replay · 16134f978207 · seed 4256868250
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 248.85s (0:04:08) ======

    replay · 16134f978207 · seed 1633004834
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 219.92s (0:03:39) ======

    replay · 16134f978207 · seed 3298424929
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 226.18s (0:03:46) ======

    replay · 16134f978207 · seed 3585157734
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 203.69s (0:03:23) ======

    replay · 16134f978207 · seed 2215252301
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 252.43s (0:04:12) ======

    replay · 16134f978207 · seed 3445712638
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 250.24s (0:04:10) ======

    replay · 16134f978207 · seed 3026378083
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 244.45s (0:04:04) ======

    replay · 16134f978207 · seed 576836016
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 244.35s (0:04:04) ======

    replay · 16134f978207 · seed 3046621989
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 245.15s (0:04:05) ======

    replay · 16134f978207 · seed 4143487959
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 207.53s (0:03:27) ======

    replay · 16134f978207 · seed 155460197
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 208.10s (0:03:28) ======

    replay · 16134f978207 · seed 898663868
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 221.15s (0:03:41) ======

    replay · 16134f978207 · seed 4071557597
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 228.70s (0:03:48) ======

    replay · 16134f978207 · seed 2014897122
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 208.93s (0:03:28) ======

    shuffled · 16134f978207 · seed 2251193077
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 252.67s (0:04:12) ======

    shuffled · 16134f978207 · seed 3175758516
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 191.50s (0:03:11) ======

    shuffled · 16134f978207 · seed 1625595392
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 241.67s (0:04:01) ======

    shuffled · 16134f978207 · seed 499798998
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 243.82s (0:04:03) ======

    shuffled · 16134f978207 · seed 1469792791
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 230.85s (0:03:50) ======

    shuffled · 16134f978207 · seed 423539972
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 244.81s (0:04:04) ======

    shuffled · 16134f978207 · seed 251025176
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 244.18s (0:04:04) ======

    shuffled · 16134f978207 · seed 1960805525
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 200.95s (0:03:20) ======

    shuffled · 16134f978207 · seed 2625561092
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 221.72s (0:03:41) ======

    shuffled · 16134f978207 · seed 3585336434
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 199.39s (0:03:19) ======

    shuffled · 16134f978207 · seed 3079598252
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 245.65s (0:04:05) ======

    shuffled · 16134f978207 · seed 1683371096
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — failed
        @pytest.mark.asyncio
        async def test_the_replace_path_expiry_audit_row_names_an_unknown_outcome(self, ask):
            """Review finding (trinity-enterprise#844): the sweep's `expired` audit
            row carried the marker but #3247's in-transaction expiry — the second
            timeout writer — wrote its own `expired` audit row without it, so the
            same bypass read differently depending on which writer the clock used."""
            old = _raise(ask, self.AGENT, _body("ra-old", expires_at=_iso(20)))
            from sqlalchemy import update
            from db.engine import get_engine
            from db.tables import operator_queue
            with get_engine().begin() as conn:
                conn.execute(update(operator_queue).where(operator_queue.c.id == old["id"])
                             .values(expires_at=_iso(-5)))
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 235.67s (0:03:55) ======

    replay · 3161f5f90d71 · seed 1897899580
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 222.62s (0:03:42) ======

    replay · 3161f5f90d71 · seed 1515303361
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 222.31s (0:03:42) =

    replay · 3161f5f90d71 · seed 4108097109
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 235.46s (0:03:55) ======

    replay · 3161f5f90d71 · seed 3711438588
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 239.07s (0:03:59) =

    replay · 3161f5f90d71 · seed 2652070111
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 244.94s (0:04:04) ======

    replay · 3161f5f90d71 · seed 3391763044
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 194.18s (0:03:14) ======

    replay · 3161f5f90d71 · seed 1777509845
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    ===== 1058 passed, 1 skipped, 186 warnings, 8 errors in 234.51s (0:03:54) ======

    replay · 3161f5f90d71 · seed 886827469
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 223.47s (0:03:43) =

    replay · 3161f5f90d71 · seed 1857626637
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 208.94s (0:03:28) ======

    replay · 3161f5f90d71 · seed 3034489163
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 222.65s (0:03:42) ======

    replay · 3161f5f90d71 · seed 870954454
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 220.11s (0:03:40) ======

    replay · 3161f5f90d71 · seed 1600074004
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 220.02s (0:03:40) ======

    replay · 3161f5f90d71 · seed 4192889209
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 236.16s (0:03:56) =

    replay · 3161f5f90d71 · seed 1033534933
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 239.38s (0:03:59) ======

    replay · 3161f5f90d71 · seed 113921331
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    ===== 1058 passed, 1 skipped, 186 warnings, 8 errors in 214.65s (0:03:34) ======

    replay · 3161f5f90d71 · seed 2458998479
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 230.10s (0:03:50) =

    replay · 3161f5f90d71 · seed 713485384
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 205.37s (0:03:25) ======

    replay · 3161f5f90d71 · seed 2268118413
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 244.94s (0:04:04) ======

    replay · 3161f5f90d71 · seed 215101608
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 246.52s (0:04:06) ======

    replay · 3161f5f90d71 · seed 3790287808
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_no_account_only_uses_ip_bucket — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 185 warnings, 8 errors in 236.77s (0:03:56) =

    replay · 3161f5f90d71 · seed 259722917
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 247.99s (0:04:07) =

    replay · 3161f5f90d71 · seed 3968574930
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 248.32s (0:04:08) ======

    replay · 3161f5f90d71 · seed 3816781695
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_no_account_only_uses_ip_bucket — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 240.66s (0:04:00) =

    replay · 3161f5f90d71 · seed 3188871932
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 232.07s (0:03:52) ======

    replay · 3161f5f90d71 · seed 915651166
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 242.06s (0:04:02) ======

    replay · 3161f5f90d71 · seed 3407370579
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 245.61s (0:04:05) ======

    replay · 3161f5f90d71 · seed 1633004834
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    ===== 1058 passed, 1 skipped, 186 warnings, 8 errors in 241.04s (0:04:01) ======

    replay · 3161f5f90d71 · seed 3569449225
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 231.82s (0:03:51) ======

    replay · 3161f5f90d71 · seed 2828928380
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 239.26s (0:03:59) ======

    replay · 3161f5f90d71 · seed 3298424929
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 233.46s (0:03:53) =

    replay · 3161f5f90d71 · seed 3585157734
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_no_account_only_uses_ip_bucket — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 233.67s (0:03:53) =

    replay · 3161f5f90d71 · seed 1175636662
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 215.68s (0:03:35) ======

    replay · 3161f5f90d71 · seed 1725252280
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 228.45s (0:03:48) ======

    replay · 3161f5f90d71 · seed 3445712638
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 204.93s (0:03:24) =

    replay · 3161f5f90d71 · seed 3599912710
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 197.07s (0:03:17) ======

    replay · 3161f5f90d71 · seed 1041905803
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 236.19s (0:03:56) ======

    replay · 3161f5f90d71 · seed 3026378083
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_no_account_only_uses_ip_bucket — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 215.52s (0:03:35) =

    replay · 3161f5f90d71 · seed 2150931238
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 197.35s (0:03:17) ======

    replay · 3161f5f90d71 · seed 657413207
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 211.79s (0:03:31) ======

    replay · 3161f5f90d71 · seed 3046621989
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 203.48s (0:03:23) =

    replay · 3161f5f90d71 · seed 4143487959
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 200.12s (0:03:20) =

    replay · 3161f5f90d71 · seed 155460197
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 205.66s (0:03:25) =

    replay · 3161f5f90d71 · seed 898663868
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 206.63s (0:03:26) =

    replay · 3161f5f90d71 · seed 2014897122
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_no_account_only_uses_ip_bucket — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 201.92s (0:03:21) =

    shuffled · 3161f5f90d71 · seed 3325192949
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 246.74s (0:04:06) =

    shuffled · 3161f5f90d71 · seed 2168756246
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 248.81s (0:04:08) =

    shuffled · 3161f5f90d71 · seed 1599275810
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    ===== 1058 passed, 1 skipped, 186 warnings, 8 errors in 211.07s (0:03:31) ======

    shuffled · 3161f5f90d71 · seed 3676054154
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 253.32s (0:04:13) =

    shuffled · 3161f5f90d71 · seed 2278068537
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 245.79s (0:04:05) ======

    shuffled · 3161f5f90d71 · seed 4270784122
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 236.49s (0:03:56) ======

    shuffled · 3161f5f90d71 · seed 1539503786
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 236.41s (0:03:56) =

    shuffled · 3161f5f90d71 · seed 850086547
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 199.74s (0:03:19) =

    shuffled · 3161f5f90d71 · seed 3057540899
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 242.71s (0:04:02) ======

    shuffled · 3161f5f90d71 · seed 1140442773
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 275.44s (0:04:35) ======

    shuffled · 3161f5f90d71 · seed 1610723752
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 245.84s (0:04:05) ======

    shuffled · 3161f5f90d71 · seed 2800057729
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 239.50s (0:03:59) ======

    replay · a8b8c920b6e7 · seed 1897899580
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 251.85s (0:04:11) ======

    replay · a8b8c920b6e7 · seed 1515303361
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 4 failed, 1054 passed, 1 skipped, 186 warnings, 8 errors in 250.45s (0:04:10) =

    replay · a8b8c920b6e7 · seed 4108097109
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 250.84s (0:04:10) ======

    replay · a8b8c920b6e7 · seed 3711438588
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 4 failed, 1054 passed, 1 skipped, 186 warnings, 8 errors in 249.87s (0:04:09) =

    replay · d0cd635fd38a · seed 1897899580
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_an_already_replaced_ask_names_its_successor — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    = 2 failed, 1027 passed, 1 skipped, 185 warnings, 37 errors in 251.73s (0:04:11) =

    replay · d0cd635fd38a · seed 1515303361
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_missing_blank_or_oversized_reason_is_refused_and_nothing_is_written[empty] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    = 2 failed, 1019 passed, 1 skipped, 185 warnings, 45 errors in 253.08s (0:04:13) =

    replay · d0cd635fd38a · seed 4108097109
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawRoute::test_only_the_agent_itself_may_withdraw[another-agents-key] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    = 2 failed, 1027 passed, 1 skipped, 185 warnings, 37 errors in 252.14s (0:04:12) =

    replay · d0cd635fd38a · seed 3711438588
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_pending_ask_past_its_deadline_is_withdrawn_like_a_persons_cancel — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    = 2 failed, 1019 passed, 1 skipped, 185 warnings, 45 errors in 255.26s (0:04:15) =

    base-check · 57bc6c1a3f4f · seed 1897899580
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 252.31s (0:04:12) ======

    base-check · 57bc6c1a3f4f · seed 4108097109
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 252.77s (0:04:12) ======

    base-check · 57bc6c1a3f4f · seed 1515303361
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-ab7f9ebd7d60fe1b2b0bbdf9/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-ab7f9ebd7d60fe1b2b0bbdf9/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-ab7f9ebd7d60fe1b2b0bbdf9/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 4 failed, 1054 passed, 1 skipped, 186 warnings, 8 errors in 253.97s (0:04:13) =

    base-check · 57bc6c1a3f4f · seed 3711438588
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-ae0d41a281d34ed4f09a6c80/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-ae0d41a281d34ed4f09a6c80/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-ae0d41a281d34ed4f09a6c80/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 4 failed, 1054 passed, 1 skipped, 186 warnings, 8 errors in 255.17s (0:04:15) =

    patch-confirm · d0cd635fd38a · seed 1897899580
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_an_already_replaced_ask_names_its_successor — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_an_unknown_request_id_is_a_uniform_404 — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_pending_ask_past_its_deadline_is_withdrawn_like_a_persons_cancel — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    = 2 failed, 1027 passed, 1 skipped, 185 warnings, 37 errors in 249.48s (0:04:09) =

    patch-confirm · d0cd635fd38a · seed 4108097109
    test_ent901_withdraw_ask.py::TestWithdrawRoute::test_only_the_agent_itself_may_withdraw[another-agents-key] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawRoute::test_a_blank_reason_is_a_422_with_the_named_code — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawRoute::test_only_the_agent_itself_may_withdraw[system-key-for-another-agent] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    = 2 failed, 1027 passed, 1 skipped, 185 warnings, 37 errors in 251.27s (0:04:11) =

    patch-confirm · d0cd635fd38a · seed 1515303361
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_missing_blank_or_oversized_reason_is_refused_and_nothing_is_written[empty] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_an_already_replaced_ask_names_its_successor — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_500_char_reason_is_accepted — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    = 2 failed, 1019 passed, 1 skipped, 185 warnings, 45 errors in 256.87s (0:04:16) =

    patch-confirm · d0cd635fd38a · seed 3711438588
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_pending_ask_past_its_deadline_is_withdrawn_like_a_persons_cancel — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_the_reason_is_whitespace_normalised_at_ingest — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_missing_blank_or_oversized_reason_is_refused_and_nothing_is_written[whitespace] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^
    E       NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:318: NameError: name 'asyncio' is not defined. Did you forget to import 'asyncio'?
    = 2 failed, 1019 passed, 1 skipped, 185 warnings, 45 errors in 255.76s (0:04:15) =

    replay · 7378aeb4ada8 · seed 1897899580
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_an_already_replaced_ask_names_its_successor — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    = 2 failed, 1027 passed, 1 skipped, 185 warnings, 37 errors in 277.98s (0:04:37) =

    replay · 7378aeb4ada8 · seed 1515303361
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_missing_blank_or_oversized_reason_is_refused_and_nothing_is_written[empty] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    = 2 failed, 1019 passed, 1 skipped, 185 warnings, 45 errors in 278.33s (0:04:38) =

    replay · 7378aeb4ada8 · seed 4108097109
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawRoute::test_only_the_agent_itself_may_withdraw[another-agents-key] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    = 2 failed, 1027 passed, 1 skipped, 185 warnings, 37 errors in 276.18s (0:04:36) =

    replay · 7378aeb4ada8 · seed 3711438588
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_pending_ask_past_its_deadline_is_withdrawn_like_a_persons_cancel — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    = 2 failed, 1019 passed, 1 skipped, 185 warnings, 45 errors in 278.55s (0:04:38) =

    base-check · 57bc6c1a3f4f · seed 4108097109
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 270.05s (0:04:30) ======

    base-check · 57bc6c1a3f4f · seed 1897899580
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — failed
        @pytest.mark.asyncio
        async def test_a_repeated_withdraw_replays_without_a_second_ending(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-twice"))
            first = _withdraw(ask, self.AGENT, "ws-twice", reason="moot")
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — failed
        @pytest.mark.asyncio
        async def test_a_withdraw_ends_the_ask_records_it_and_announces_it(self, ask):
            raised = _raise(ask, self.AGENT, _body("ws-1"))
    >       await _drain()                       # the `raised` announcement lands first
            ^^^^^^^^^^^^^^
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — failed
        @pytest.mark.asyncio
        async def test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that(self, real_db, sink):
            agent = "agent-844-audit"
            unheld = _seed(real_db, agent, "au-1", raised_by="agent", channel="mcp")
            held = _seed(real_db, agent, "au-2", raised_by="gate", channel="gate")
            sink.svc.expire()
    >       await _drain()
        await asyncio.gather(*pending, return_exceptions=True)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        fut = ensure_future(arg, loop=loop)
              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
        def ensure_future(coro_or_future, *, loop=None):
            """Wrap a coroutine or an awaitable in a future.
        
            If the argument is a Future, it is returned directly.
            """
            if futures.isfuture(coro_or_future):
                if loop is not None and loop is not futures._get_loop(coro_or_future):
    >               raise ValueError('The future belongs to a different loop than '
                                    'the one specified as the loop argument')
    E               ValueError: The future belongs to a different loop than the one specified as the loop argument
    /home/nightshift/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu/lib/python3.13/asyncio/tasks.py:739: ValueError: The future belongs to a different loop than the one specified as the loop argument
    ===== 4 failed, 1062 passed, 1 skipped, 186 warnings in 278.58s (0:04:38) ======

    base-check · 57bc6c1a3f4f · seed 1515303361
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-2b5ba49ee5ec96712fa4c098/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-2b5ba49ee5ec96712fa4c098/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-2b5ba49ee5ec96712fa4c098/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 4 failed, 1054 passed, 1 skipped, 186 warnings, 8 errors in 274.60s (0:04:34) =

    base-check · 57bc6c1a3f4f · seed 3711438588
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-43d2580efc0e554ac25c6e18/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-43d2580efc0e554ac25c6e18/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — error
            models_mod.User = type("User", (), {})
            stubs["models"] = models_mod
        
            services_pkg = types.ModuleType("services")
            services_pkg.__path__ = []
            audit_mod = types.ModuleType("services.platform_audit_service")
            audit_mod.platform_audit_service = types.SimpleNamespace(
                log=lambda *a, **k: None,
            )
            audit_mod.AuditEventType = types.SimpleNamespace(AUTHENTICATION="authentication")
            stubs["services"] = services_pkg
            stubs["services.platform_audit_service"] = audit_mod
            # auth.py grew `from services import login_policy_gate` (ent#849). The stub
            # `services` package has no __path__ entries, so that import resolves ONLY
            # through sys.modules — without this stub the file passed solely when an
            # earlier test had already cached the real module, and errored when run on
            # its own. Not exercised by the rate-limit paths.
            policy_mod = types.ModuleType("services.login_policy_gate")
            policy_mod.email_code_allowed = lambda: True
            services_pkg.login_policy_gate = policy_mod
            stubs["services.login_policy_gate"] = policy_mod
        
            routers_pkg = types.ModuleType("routers")
            routers_pkg.__path__ = []
            stubs["routers"] = routers_pkg
        
            for name, mod in stubs.items():
                monkeypatch.setitem(sys.modules, name, mod)
        
            spec = importlib.util.spec_from_file_location(
                "routers.auth_under_test",
                str(_BACKEND / "routers" / "auth.py"),
            )
            module = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = module
    >       spec.loader.exec_module(module)
        ???
        ???
        """
        Authentication routes for the Trinity backend.
        """
        import asyncio
        import contextlib
        import logging
        from datetime import timedelta
        from typing import Optional
        from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
        from fastapi.exceptions import RequestValidationError
        from fastapi.responses import JSONResponse
        from fastapi.security import OAuth2PasswordRequestForm
        import jwt
        from jwt import PyJWTError
        import redis
        from pydantic import ValidationError
        
        from models import Token
        from services.platform_audit_service import platform_audit_service, AuditEventType
    >   from services import channel_login_limit, login_policy_gate
    E   ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    /home/nightshift/nightjar/worktrees/base-43d2580efc0e554ac25c6e18/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 4 failed, 1054 passed, 1 skipped, 186 warnings, 8 errors in 276.18s (0:04:36) =

    patch-confirm · 7378aeb4ada8 · seed 4108097109
    test_ent901_withdraw_ask.py::TestWithdrawRoute::test_only_the_agent_itself_may_withdraw[another-agents-key] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawRoute::test_a_blank_reason_is_a_422_with_the_named_code — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawRoute::test_only_the_agent_itself_may_withdraw[system-key-for-another-agent] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    = 2 failed, 1027 passed, 1 skipped, 185 warnings, 37 errors in 234.93s (0:03:54) =

    patch-confirm · 7378aeb4ada8 · seed 1515303361
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_missing_blank_or_oversized_reason_is_refused_and_nothing_is_written[empty] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_an_already_replaced_ask_names_its_successor — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_500_char_reason_is_accepted — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    = 2 failed, 1019 passed, 1 skipped, 185 warnings, 45 errors in 249.02s (0:04:09) =

    patch-confirm · 7378aeb4ada8 · seed 3711438588
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_pending_ask_past_its_deadline_is_withdrawn_like_a_persons_cancel — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_the_reason_is_whitespace_normalised_at_ingest — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_missing_blank_or_oversized_reason_is_refused_and_nothing_is_written[whitespace] — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    = 2 failed, 1019 passed, 1 skipped, 185 warnings, 45 errors in 250.07s (0:04:10) =

    patch-confirm · 7378aeb4ada8 · seed 1897899580
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_an_already_replaced_ask_names_its_successor — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_an_unknown_request_id_is_a_uniform_404 — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_pending_ask_past_its_deadline_is_withdrawn_like_a_persons_cancel — error
        @pytest.fixture
        def ask(real_db, monkeypatch):
            """The real sink over the real SQLite; the world around it stubbed (the
            ent#611 fixture): audit + broadcast recorded, owner, thread, opt-in, rate."""
            from types import SimpleNamespace
            import services.ask_service as svc
            import services.operator_queue_service as oqs
            import services.operator_resume_service as ors
            from services import assignment_provider
            from services.rate_limiter import RateLimitResult
        
            audit, sent, events, wakes = [], [], [], []
            state = {"owner": OWNER, "rate_ok": True, "opted_in": False}
        
            class _Audit:
                async def log(self, **kw):
                    audit.append(kw)
                    return "evt"
        
            class _WS:
                async def broadcast(self, message):
                    sent.append(json.loads(message))
        
            monkeypatch.setattr(svc, "platform_audit_service", _Audit())
            monkeypatch.setattr(svc, "_websocket_manager", _WS())
            monkeypatch.setattr(svc, "_owner_email", lambda agent: state["owner"])
            monkeypatch.setattr(oqs, "_workspace_attachment", lambda agent, email, **_: (f"thread-{email}", False))
            monkeypatch.setattr(real_db, "get_operator_resume_enabled", lambda agent: state["opted_in"], raising=False)
            # ent#1102: the gate is `wake_policy.resolve`, which reads the tri-state column first and
            # fails closed for an agent with no ownership row — the fixture agent has none, so the
            # owner's switch is stated there explicitly (True = on, False = off).
            monkeypatch.setattr(real_db, "get_wake_on_ending", lambda agent: bool(state["opted_in"]), raising=False)
            monkeypatch.setattr(oqs.rate_limiter, "check",
                                lambda *a, **k: RateLimitResult(state["rate_ok"], 10, 0, 60))
            monkeypatch.setattr(ors, "spawn_ending_dispatch", lambda rows, **kw: wakes.append(("ending", rows, kw)))
            monkeypatch.setattr(ors, "spawn_resume_dispatch", lambda item, **kw: wakes.append(("resume", item, kw)))
            svc.register_ending_observer(events.append)
            assignment_provider.clear_provider()
    >       ors.remember_host_loop(asyncio.get_running_loop())
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^
    E       RuntimeError: no running event loop
    /home/nightshift/nightjar/worktrees/fix-test-ent901-withdraw-ask-py-testwithdrawsink-test-a-repeated-wit-9e7ac5d7da25-20261222-153440/tests/unit/test_ent901_withdraw_ask.py:319: RuntimeError: no running event loop
    = 2 failed, 1027 passed, 1 skipped, 185 warnings, 37 errors in 246.59s (0:04:06) =
