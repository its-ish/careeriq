from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date
from math import sqrt

MIN_APPLICATIONS = 15
MIN_PER_GROUP = 4
Z_95 = 1.96
TOP_COMPANIES = 10
TOP_SKILLS = 10

STATUSES = [
    "Wishlist",
    "Applied",
    "Assessment",
    "Shortlisted",
    "Interview",
    "Offer Received",
    "Rejected",
]
INTERVIEW_STAGE = {"Interview", "Offer Received"}


@dataclass(frozen=True)
class AppRecord:
    status: str
    reached: frozenset[str]
    applied_date: date | None
    company: str | None
    skills: frozenset[str]
    job_type: str | None


@dataclass(frozen=True)
class Rate:
    count: int
    total: int
    rate: float | None
    low: float | None
    high: float | None


@dataclass(frozen=True)
class CompanyStat:
    company: str
    applications: int
    interviews: int
    rejections: int


@dataclass(frozen=True)
class SkillOutcome:
    skill: str
    applications: int
    shortlisted: Rate
    interview: Rate


@dataclass(frozen=True)
class GroupOutcome:
    name: str
    applications: int
    interview: Rate


@dataclass(frozen=True)
class Analytics:
    total: int
    submitted: int
    by_status: dict[str, int]
    interview_rate: Rate
    shortlist_rate: Rate
    rejection_rate: Rate
    monthly: list[tuple[str, int]]
    without_date: int
    companies: list[CompanyStat]
    top_skills: list[tuple[str, int]]
    insights_available: bool
    min_applications: int
    min_per_group: int
    skill_outcomes: list[SkillOutcome]
    job_type_outcomes: list[GroupOutcome]


def wilson(count: int, total: int) -> Rate:
    if total == 0:
        return Rate(0, 0, None, None, None)
    p = count / total
    z2 = Z_95 * Z_95
    denominator = 1 + z2 / total
    center = (p + z2 / (2 * total)) / denominator
    margin = Z_95 * sqrt(p * (1 - p) / total + z2 / (4 * total * total)) / denominator
    return Rate(count, total, p, max(0.0, center - margin), min(1.0, center + margin))


def _month_range(first: tuple[int, int], last: tuple[int, int]):
    year, month = first
    while (year, month) <= last:
        yield year, month
        month += 1
        if month == 13:
            year, month = year + 1, 1


def _monthly(records) -> tuple[list[tuple[str, int]], int]:
    counts = Counter(
        (record.applied_date.year, record.applied_date.month)
        for record in records
        if record.applied_date is not None
    )
    without_date = sum(1 for record in records if record.applied_date is None)
    if not counts:
        return [], without_date
    series = [
        (f"{year}-{month:02d}", counts.get((year, month), 0))
        for year, month in _month_range(min(counts), max(counts))
    ]
    return series, without_date


def _companies(records) -> list[CompanyStat]:
    groups: dict[str, list[AppRecord]] = defaultdict(list)
    for record in records:
        groups[record.company or "Not specified"].append(record)
    stats = [
        CompanyStat(
            company=name,
            applications=len(items),
            interviews=sum(1 for item in items if item.reached & INTERVIEW_STAGE),
            rejections=sum(1 for item in items if "Rejected" in item.reached),
        )
        for name, items in groups.items()
    ]
    stats.sort(key=lambda stat: (-stat.applications, stat.company))
    return stats[:TOP_COMPANIES]


def _skill_outcomes(submitted) -> list[SkillOutcome]:
    groups: dict[str, list[AppRecord]] = defaultdict(list)
    for record in submitted:
        for skill in record.skills:
            groups[skill].append(record)
    outcomes = []
    for skill, items in groups.items():
        if len(items) < MIN_PER_GROUP:
            continue
        outcomes.append(
            SkillOutcome(
                skill=skill,
                applications=len(items),
                shortlisted=wilson(
                    sum(1 for item in items if "Shortlisted" in item.reached), len(items)
                ),
                interview=wilson(
                    sum(1 for item in items if item.reached & INTERVIEW_STAGE), len(items)
                ),
            )
        )
    outcomes.sort(key=lambda outcome: (-outcome.applications, outcome.skill))
    return outcomes


def _job_type_outcomes(submitted) -> list[GroupOutcome]:
    groups: dict[str, list[AppRecord]] = defaultdict(list)
    for record in submitted:
        if record.job_type:
            groups[record.job_type].append(record)
    outcomes = [
        GroupOutcome(
            name=name,
            applications=len(items),
            interview=wilson(
                sum(1 for item in items if item.reached & INTERVIEW_STAGE), len(items)
            ),
        )
        for name, items in groups.items()
        if len(items) >= MIN_PER_GROUP
    ]
    outcomes.sort(key=lambda outcome: (-outcome.applications, outcome.name))
    return outcomes


def compute_analytics(records: list[AppRecord]) -> Analytics:
    status_counts = Counter(record.status for record in records)
    by_status = {status: status_counts.get(status, 0) for status in STATUSES}

    submitted = [record for record in records if record.reached - {"Wishlist"}]
    total_submitted = len(submitted)
    monthly, without_date = _monthly(records)

    skill_counts = Counter(skill for record in records for skill in record.skills)
    top_skills = sorted(skill_counts.items(), key=lambda item: (-item[1], item[0]))[:TOP_SKILLS]

    insights_available = total_submitted >= MIN_APPLICATIONS
    return Analytics(
        total=len(records),
        submitted=total_submitted,
        by_status=by_status,
        interview_rate=wilson(
            sum(1 for record in submitted if record.reached & INTERVIEW_STAGE), total_submitted
        ),
        shortlist_rate=wilson(
            sum(1 for record in submitted if "Shortlisted" in record.reached), total_submitted
        ),
        rejection_rate=wilson(
            sum(1 for record in submitted if "Rejected" in record.reached), total_submitted
        ),
        monthly=monthly,
        without_date=without_date,
        companies=_companies(records),
        top_skills=top_skills,
        insights_available=insights_available,
        min_applications=MIN_APPLICATIONS,
        min_per_group=MIN_PER_GROUP,
        skill_outcomes=_skill_outcomes(submitted) if insights_available else [],
        job_type_outcomes=_job_type_outcomes(submitted) if insights_available else [],
    )