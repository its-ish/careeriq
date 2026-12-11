from app.core.rate_limit import RateLimiter, too_many


class FakeClock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


def make(max_failures=3, window=900, **kwargs):
    clock = FakeClock()
    return RateLimiter(max_failures, window, clock=clock, **kwargs), clock


def test_attempts_under_the_limit_are_allowed():
    limiter, _clock = make()
    limiter.record_failure("a")
    limiter.record_failure("a")

    assert limiter.retry_after("a") == 0


def test_reaching_the_limit_blocks_for_the_whole_window():
    limiter, _clock = make()
    for _ in range(3):
        limiter.record_failure("a")

    assert limiter.retry_after("a") == 900


def test_the_window_slides_as_old_failures_expire():
    limiter, clock = make()
    limiter.record_failure("a")
    clock.now += 400
    limiter.record_failure("a")
    clock.now += 400
    limiter.record_failure("a")

    assert limiter.retry_after("a") == 100

    clock.now += 100

    assert limiter.retry_after("a") == 0


def test_failures_outside_the_window_are_forgotten():
    limiter, clock = make()
    limiter.record_failure("a")
    limiter.record_failure("a")
    clock.now += 901
    limiter.record_failure("a")

    assert limiter.retry_after("a") == 0


def test_keys_are_independent():
    limiter, _clock = make()
    for _ in range(3):
        limiter.record_failure("a")

    assert limiter.retry_after("a") > 0
    assert limiter.retry_after("b") == 0


def test_reset_and_clear_remove_failures():
    limiter, _clock = make()
    for key in ("a", "b"):
        for _ in range(3):
            limiter.record_failure(key)

    limiter.reset("a")
    assert limiter.retry_after("a") == 0
    assert limiter.retry_after("b") > 0

    limiter.clear()
    assert limiter.retry_after("b") == 0


def test_retry_time_is_rounded_up_to_whole_seconds():
    limiter, clock = make(max_failures=1)
    limiter.record_failure("a")
    clock.now += 0.5

    assert limiter.retry_after("a") == 900


def test_the_number_of_remembered_keys_is_capped():
    limiter, _clock = make(max_failures=1, max_keys=2)
    for key in ("a", "b", "c"):
        limiter.record_failure(key)

    assert limiter.retry_after("a") == 0
    assert limiter.retry_after("b") > 0
    assert limiter.retry_after("c") > 0


def test_the_error_names_the_wait_in_minutes_and_sets_retry_after():
    error = too_many(61)

    assert error.status_code == 429
    assert error.detail == "Too many failed attempts. Try again in 2 minutes."
    assert error.headers["Retry-After"] == "61"
    assert too_many(30).detail == "Too many failed attempts. Try again in 1 minute."

def test_acquire_allows_up_to_the_limit_and_then_returns_the_wait():
    limiter, _clock = make()

    assert [limiter.acquire("a") for _ in range(3)] == [0, 0, 0]
    assert limiter.acquire("a") == 900
    assert limiter.acquire("b") == 0


def test_acquire_frees_up_after_the_window():
    limiter, clock = make()
    for _ in range(3):
        limiter.acquire("a")

    clock.now += 901

    assert limiter.acquire("a") == 0


def test_too_many_uses_the_subject_in_the_message():
    assert too_many(120, "uploads").detail == "Too many uploads. Try again in 2 minutes."