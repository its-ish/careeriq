import re

HEADINGS = {
    "education": ("education", "academic background", "academics", "qualifications"),
    "experience": (
        "experience",
        "work experience",
        "professional experience",
        "employment history",
        "employment",
        "work history",
    ),
    "other": (
        "skills",
        "technical skills",
        "projects",
        "certifications",
        "summary",
        "profile",
        "objective",
        "career summary",
        "achievements",
        "awards",
        "interests",
        "languages",
        "references",
        "publications",
    ),
}

MAX_SECTION_CHARS = 3000
_HEADING_LOOKUP = {
    phrase: group for group, phrases in HEADINGS.items() for phrase in phrases
}
_EXPERIENCE_YEARS = re.compile(
    r"\b(\d{1,2})\+?\s*(?:years?|yrs?)\b(?:\s+of)?[^.\n]{0,40}?\bexperience\b",
    re.IGNORECASE,
)


def _heading_group(line: str) -> str | None:
    cleaned = re.sub(r"[^a-z ]", "", line.lower()).strip()
    if not cleaned or len(line.strip()) > 40:
        return None
    return _HEADING_LOOKUP.get(cleaned)


def extract_sections(text: str) -> dict[str, str | None]:
    collected: dict[str, list[str]] = {}
    current = None
    for line in text.splitlines():
        group = _heading_group(line)
        if group is not None:
            current = group if group in ("education", "experience") else None
            if current:
                collected.setdefault(current, [])
            continue
        if current and line.strip():
            collected[current].append(line.strip())

    result: dict[str, str | None] = {"education": None, "experience": None}
    for name, lines in collected.items():
        body = "\n".join(lines)[:MAX_SECTION_CHARS].strip()
        result[name] = body or None
    return result


def find_years_of_experience(text: str) -> int | None:
    years = [int(match.group(1)) for match in _EXPERIENCE_YEARS.finditer(text)]
    plausible = [value for value in years if 0 < value <= 50]
    return max(plausible) if plausible else None