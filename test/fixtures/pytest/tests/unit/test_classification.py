"""Classification controls. Order changes the suite result; state is process-local."""
import pytest

prepared = False
used = False


def test_prepare():
    global prepared
    prepared = True


@pytest.fixture
def required_state():
    if not prepared:
        raise ImportError('a predecessor must prepare the state')
    return prepared


def test_needs_setup(required_state):
    assert required_state


def test_self_polluting():
    global used
    assert not prepared and not used
    used = True


def test_second_victim():
    assert not prepared


def test_network():
    if prepared:
        raise ConnectionError('fixture network failure')
