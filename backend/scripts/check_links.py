import sys

import httpx

from app.data.learning_resources import RESOURCES


def main() -> int:
    failures = 0
    headers = {"User-Agent": "CareerIQ-link-check"}
    with httpx.Client(follow_redirects=True, timeout=20, headers=headers) as client:
        for skill, entry in RESOURCES.items():
            for _title, url, _level, _note in entry["links"]:
                try:
                    status = client.get(url).status_code
                    ok = status < 400
                except httpx.HTTPError as error:
                    status = type(error).__name__
                    ok = False
                print("OK  " if ok else "FAIL", status, skill, url)
                failures += 0 if ok else 1
    print(f"{failures} problem(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())