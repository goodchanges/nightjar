# Verification failures

`2026-12-22T04-42-35.248Z`

    replay · 7b8579a66412 · seed 238899598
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
    ===== 2 failed, 1064 passed, 1 skipped, 186 warnings in 210.81s (0:03:30) ======

    replay · ec17f21c730b · seed 951887460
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
    ===== 3 failed, 1063 passed, 1 skipped, 186 warnings in 212.05s (0:03:32) ======

    replay · ec17f21c730b · seed 238899598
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
    /home/nightshift/nj-live/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-2026-12-22T04-42-35.248Z/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 233.36s (0:03:53) =

    replay · ec17f21c730b · seed 3672571430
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
    ===== 3 failed, 1063 passed, 1 skipped, 186 warnings in 232.03s (0:03:52) ======

    replay · ec17f21c730b · seed 65309776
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
    =================== 1 failed, 1 passed, 20 warnings in 1.02s ===================

    replay · 222f76a6129a · seed 951887460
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
    ===== 3 failed, 1063 passed, 1 skipped, 186 warnings in 215.27s (0:03:35) ======

    replay · 222f76a6129a · seed 238899598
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
    /home/nightshift/nj-live/worktrees/fix-test-ent844-expired-approval-outcome-py-testthereplacepathaudits-deebc7010df0-2026-12-22T04-42-35.248Z/src/backend/routers/auth.py:20: ImportError: cannot import name 'channel_login_limit' from 'services' (unknown location)
    = 2 failed, 1056 passed, 1 skipped, 186 warnings, 8 errors in 241.58s (0:04:01) =

    replay · 222f76a6129a · seed 3672571430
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
    ===== 3 failed, 1063 passed, 1 skipped, 186 warnings in 243.07s (0:04:03) ======

    replay · 222f76a6129a · seed 3049878557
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
    =================== 1 failed, 1 passed, 20 warnings in 1.55s ===================
