from dataclasses import dataclass

from app.data.related_skills import RELATED_GROUPS

PRIORITY_ORDER = {"high": 0, "medium": 1, "low": 2}

_RELATED: dict[str, set[str]] = {}
for _group, _members in RELATED_GROUPS:
    for _name in _members:
        _RELATED.setdefault(_name, set()).update(_members)
for _name, _others in _RELATED.items():
    _others.discard(_name)


@dataclass(frozen=True)
class GapItem:
    name: str
    category: str
    is_required: bool
    status: str
    priority: str | None
    related_skills_you_have: list[str]
    other_jobs_requesting: int


@dataclass(frozen=True)
class PlanStep:
    order: int
    skill: str
    priority: str
    advice: str


@dataclass(frozen=True)
class GapAnalysis:
    matched: list[GapItem]
    partial: list[GapItem]
    missing: list[GapItem]
    plan: list[PlanStep]


def related_skills(name: str) -> set[str]:
    return set(_RELATED.get(name, set()))


def _classify(skill, resume_skills: set[str], demand: dict[str, int]) -> GapItem:
    other_jobs = demand.get(skill.name, 0)
    if skill.name in resume_skills:
        return GapItem(skill.name, skill.category, skill.is_required, "matched", None, [], other_jobs)

    related_have = sorted(related_skills(skill.name) & resume_skills)
    status = "partial" if related_have else "missing"
    if not skill.is_required:
        priority = "low"
    else:
        priority = "medium" if related_have else "high"
    return GapItem(
        skill.name, skill.category, skill.is_required, status, priority, related_have, other_jobs
    )


def _sort_key(item: GapItem):
    return (PRIORITY_ORDER[item.priority], -item.other_jobs_requesting, item.name)


def _advice(item: GapItem) -> str:
    if item.is_required and item.status == "missing":
        text = f"Learn {item.name}. It is required for this job and was not found on your resume."
    elif item.is_required:
        have = ", ".join(item.related_skills_you_have)
        text = f"Strengthen {item.name}. Your resume lists {have}, which is related, so build on that."
    elif item.status == "missing":
        text = f"Optional: {item.name} is a nice to have for this job."
    else:
        have = ", ".join(item.related_skills_you_have)
        text = f"Optional: {item.name} is a nice to have, and your {have} gives you a head start."
    if item.other_jobs_requesting:
        text += f" {item.other_jobs_requesting} other job(s) you track also list it."
    return text


def analyze_gap(
    resume_skills: set[str], job_skills, demand: dict[str, int] | None = None
) -> GapAnalysis:
    demand = demand or {}
    items = [_classify(skill, resume_skills, demand) for skill in job_skills]

    matched = sorted((item for item in items if item.status == "matched"), key=lambda i: i.name)
    partial = sorted((item for item in items if item.status == "partial"), key=_sort_key)
    missing = sorted((item for item in items if item.status == "missing"), key=_sort_key)

    gaps = sorted(partial + missing, key=_sort_key)
    plan = [
        PlanStep(order, item.name, item.priority, _advice(item))
        for order, item in enumerate(gaps, start=1)
    ]
    return GapAnalysis(matched, partial, missing, plan)