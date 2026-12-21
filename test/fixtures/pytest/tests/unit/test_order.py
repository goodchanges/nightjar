"""Order-dependent by design, only in Nightjar's disposable integration fixture."""
import os
from pathlib import Path

import pytest

state = []


def test_polluter():
    state.append(1)


def test_victim():
    assert not state


@pytest.mark.parametrize("label", ["a.b::c"])
def test_environment(label):
    assert label == "a.b::c"
    assert "GEMINI_API_KEY" not in os.environ
    assert "SONAR_TOKEN" not in os.environ
    assert "SONARQUBE_TOKEN" not in os.environ
    assert os.environ["PYTHONDONTWRITEBYTECODE"] == "1"
    assert Path.home() != Path(os.environ["TMPDIR"])
    assert not str(Path.home()).startswith("/dev/shm")


@pytest.mark.slow
def test_deselected():
    assert True
