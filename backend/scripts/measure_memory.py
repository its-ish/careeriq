import ctypes
import importlib
import sys
import time
from ctypes import wintypes

if sys.platform != "win32":
    raise SystemExit("This measuring script is written for Windows.")

MB = 1024 * 1024
SENTENCE = (
    "Built and deployed REST APIs with Python, FastAPI and PostgreSQL, "
    "and containerised them with Docker on AWS."
)
TYPICAL_RESUME = "\n".join([SENTENCE] * 30)
WORST_RESUME = "\n".join([SENTENCE] * (100_000 // len(SENTENCE)))
JOB = (
    "Requirements\nPython\nFastAPI\nPostgreSQL\nAWS\n"
    "We build backend services and APIs for job seekers.\nNice to have\nDocker\n"
)


class MemoryCounters(ctypes.Structure):
    _fields_ = [
        ("cb", wintypes.DWORD),
        ("PageFaultCount", wintypes.DWORD),
        ("PeakWorkingSetSize", ctypes.c_size_t),
        ("WorkingSetSize", ctypes.c_size_t),
        ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
        ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
        ("PagefileUsage", ctypes.c_size_t),
        ("PeakPagefileUsage", ctypes.c_size_t),
        ("PrivateUsage", ctypes.c_size_t),
    ]


kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
psapi = ctypes.WinDLL("psapi", use_last_error=True)
kernel32.GetCurrentProcess.restype = wintypes.HANDLE
psapi.GetProcessMemoryInfo.argtypes = [
    wintypes.HANDLE,
    ctypes.POINTER(MemoryCounters),
    wintypes.DWORD,
]
psapi.GetProcessMemoryInfo.restype = wintypes.BOOL

rows = []


def snapshot(label: str, seconds: float) -> None:
    counters = MemoryCounters()
    counters.cb = ctypes.sizeof(counters)
    handle = kernel32.GetCurrentProcess()
    if not psapi.GetProcessMemoryInfo(handle, ctypes.byref(counters), counters.cb):
        raise ctypes.WinError(ctypes.get_last_error())
    rows.append(
        (
            label,
            counters.WorkingSetSize / MB,
            counters.PeakWorkingSetSize / MB,
            counters.PrivateUsage / MB,
            seconds,
        )
    )


def stage(label: str, action) -> None:
    started = time.perf_counter()
    action()
    snapshot(label, time.perf_counter() - started)


def main() -> None:
    snapshot("Python started", 0.0)

    stage("App imported", lambda: importlib.import_module("app.main"))

    from app.services.embeddings import embed, get_model
    from app.services.matching import semantic_similarity
    from app.services.skills import extract_skills

    stage("Skill matcher built", lambda: extract_skills("Python and Docker"))
    stage("Model loaded", get_model)
    stage("First embedding", lambda: embed(["warm up"]))
    stage("Typical match (about 500 words)", lambda: semantic_similarity(TYPICAL_RESUME, JOB))
    stage("Worst-case match (100,000 characters)", lambda: semantic_similarity(WORST_RESUME, JOB))

    print()
    print(f"{'Stage':<42}{'Now MB':>10}{'Peak MB':>10}{'Private MB':>12}{'Seconds':>10}")
    for label, now, peak, private, seconds in rows:
        print(f"{label:<42}{now:>10.0f}{peak:>10.0f}{private:>12.0f}{seconds:>10.1f}")
    print()
    print(f"Highest peak working set: {max(row[2] for row in rows):.0f} MB")


if __name__ == "__main__":
    main()