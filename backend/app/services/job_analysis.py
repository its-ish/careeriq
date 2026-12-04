import re
from dataclasses import dataclass

from app.services.resume_sections import find_years_of_experience
from app.services.skills import extract_skills

PREFERRED_CUES = re.compile(
    r"\b(nice to have|preferred|bonus|a plus|good to have|desirable|optional)\b",
    re.IGNORECASE,
)
REQUIRED_CUES = re.compile(
    r"\b(required|requirements?|must|mandatory|essential|minimum)\b", re.IGNORECASE
)


@dataclass(frozen=True)
class RequiredSkill:
    name: str
    category: str
    is_required: bool


@dataclass(frozen=True)
class JobAnalysis:
    skills: list[RequiredSkill]
    years_of_experience: int | None


def _unit_is_preferred(unit: str, in_preferred_block: bool) -> bool:
    if PREFERRED_CUES.search(unit):
        return True
    if REQUIRED_CUES.search(unit):
        return False
    return in_preferred_block


def analyze_job_description(text: str) -> JobAnalysis:
    preferred_names: set[str] = set()
    required_names: set[str] = set()
    in_preferred_block = False

    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        is_heading = len(stripped) <= 40 and not stripped.endswith(".")
        if is_heading and PREFERRED_CUES.search(stripped):
            in_preferred_block = True
            continue
        if is_heading and REQUIRED_CUES.search(stripped):
            in_preferred_block = False
            continue
        for sentence in re.split(r"(?<=[.!?])\s+", stripped):
            preferred = _unit_is_preferred(sentence, in_preferred_block)
            for skill in extract_skills(sentence):
                (preferred_names if preferred else required_names).add(skill.name)

    skills = []
    for skill in extract_skills(text):
        is_required = skill.name in required_names or skill.name not in preferred_names
        skills.append(RequiredSkill(skill.name, skill.category, is_required))
    return JobAnalysis(skills, find_years_of_experience(text))