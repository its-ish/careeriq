import math
import time
from collections import deque
from collections.abc import Callable
from threading import Lock

from fastapi import HTTPException, Request, status

MAX_KEYS = 10_000


class RateLimited(Exception):
    def __init__(self, retry_after: int):
        super().__init__(f"Rate limited for {retry_after} seconds")
        self.retry_after = retry_after


def too_many(retry_after: int, subject: str = "failed attempts") -> HTTPException:
    minutes = max(1, math.ceil(retry_after / 60))
    unit = "minute" if minutes == 1 else "minutes"
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=f"Too many {subject}. Try again in {minutes} {unit}.",
        headers={"Retry-After": str(retry_after)},
    )


def client_address(request: Request) -> str:
    return request.client.host if request.client else "unknown"


class RateLimiter:
    def __init__(
        self,
        max_failures: int,
        window_seconds: int,
        clock: Callable[[], float] = time.monotonic,
        max_keys: int = MAX_KEYS,
    ):
        self.max_failures = max_failures
        self.window_seconds = window_seconds
        self._clock = clock
        self._max_keys = max_keys
        self._failures: dict[str, deque[float]] = {}
        self._lock = Lock()

    def _recent(self, key: str, now: float) -> deque[float] | None:
        events = self._failures.get(key)
        if events is None:
            return None
        cutoff = now - self.window_seconds
        while events and events[0] <= cutoff:
            events.popleft()
        if not events:
            del self._failures[key]
            return None
        return events

    def _add(self, key: str, now: float, events: deque[float] | None) -> None:
        if events is None:
            events = deque(maxlen=self.max_failures)
            self._failures[key] = events
        events.append(now)
        while len(self._failures) > self._max_keys:
            del self._failures[next(iter(self._failures))]

    def _wait(self, events: deque[float] | None, now: float) -> int:
        if events is None or len(events) < self.max_failures:
            return 0
        return max(1, math.ceil(events[0] + self.window_seconds - now))

    def retry_after(self, key: str) -> int:
        with self._lock:
            now = self._clock()
            return self._wait(self._recent(key, now), now)

    def record_failure(self, key: str) -> None:
        with self._lock:
            now = self._clock()
            self._add(key, now, self._recent(key, now))

    def acquire(self, key: str) -> int:
        with self._lock:
            now = self._clock()
            events = self._recent(key, now)
            wait = self._wait(events, now)
            if wait:
                return wait
            self._add(key, now, events)
            return 0

    def reset(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._failures.clear()


login_pair = RateLimiter(max_failures=5, window_seconds=900)
login_ip = RateLimiter(max_failures=20, window_seconds=900)
account_password = RateLimiter(max_failures=5, window_seconds=900)
register_ip = RateLimiter(max_failures=10, window_seconds=3600)
upload_user = RateLimiter(max_failures=20, window_seconds=3600)
match_user = RateLimiter(max_failures=60, window_seconds=3600)


def enforce(limiter: RateLimiter, key: str, subject: str) -> None:
    wait = limiter.acquire(key)
    if wait:
        raise too_many(wait, subject)


def clear_all() -> None:
    for limiter in (
        login_pair,
        login_ip,
        account_password,
        register_ip,
        upload_user,
        match_user,
    ):
        limiter.clear()