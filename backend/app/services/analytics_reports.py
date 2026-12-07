from dataclasses import asdict

from sqlalchemy import select
from sqlalchemy.orm import Session, contains_eager, selectinload

from app.models import Application, Job, User
from app.schemas.analytics import (
    AnalyticsRead,
    CompanyStatRead,
    GroupOutcomeRead,
    MonthCount,
    RateRead,
    SkillCount,
    SkillOutcomeRead,
    StatusCount,
)
from app.schemas.interview_schedule import InterviewRead
from app.services.analytics import Analytics, AppRecord, Rate, compute_analytics
from app.services.interviews import list_interviews
from app.services.interviews import to_read as interview_to_read

UPCOMING_LIMIT = 10


def normalise_job_type(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned.capitalize() if cleaned else None


def load_records(db: Session, user: User) -> list[AppRecord]:
    stmt = (
        select(Application)
        .join(Application.job)
        .where(Job.user_id == user.id)
        .options(
            contains_eager(Application.job).joinedload(Job.company),
            selectinload(Application.history),
        )
    )
    records = []
    for application in db.scalars(stmt).unique():
        job = application.job
        reached = {entry.status.value for entry in application.history}
        reached.add(application.status.value)
        records.append(
            AppRecord(
                status=application.status.value,
                reached=frozenset(reached),
                applied_date=application.applied_date,
                company=job.company.name if job.company else None,
                skills=frozenset(link.skill.name for link in job.job_skills),
                job_type=normalise_job_type(job.job_type),
            )
        )
    return records


def _rate(rate: Rate) -> RateRead:
    return RateRead(**asdict(rate))


def to_read(analytics: Analytics, upcoming: list[InterviewRead]) -> AnalyticsRead:
    return AnalyticsRead(
        total=analytics.total,
        submitted=analytics.submitted,
        by_status=[
            StatusCount(status=status, count=count)
            for status, count in analytics.by_status.items()
        ],
        interview_rate=_rate(analytics.interview_rate),
        shortlist_rate=_rate(analytics.shortlist_rate),
        rejection_rate=_rate(analytics.rejection_rate),
        monthly=[MonthCount(month=month, count=count) for month, count in analytics.monthly],
        without_date=analytics.without_date,
        companies=[CompanyStatRead(**asdict(stat)) for stat in analytics.companies],
        top_skills=[
            SkillCount(skill=skill, applications=count) for skill, count in analytics.top_skills
        ],
        insights_available=analytics.insights_available,
        min_applications=analytics.min_applications,
        min_per_group=analytics.min_per_group,
        skill_outcomes=[
            SkillOutcomeRead(
                skill=outcome.skill,
                applications=outcome.applications,
                shortlisted=_rate(outcome.shortlisted),
                interview=_rate(outcome.interview),
            )
            for outcome in analytics.skill_outcomes
        ],
        job_type_outcomes=[
            GroupOutcomeRead(
                name=outcome.name,
                applications=outcome.applications,
                interview=_rate(outcome.interview),
            )
            for outcome in analytics.job_type_outcomes
        ],
        upcoming_interviews=upcoming,
    )


def get_analytics(db: Session, user: User) -> AnalyticsRead:
    analytics = compute_analytics(load_records(db, user))
    upcoming = [
        interview_to_read(row)
        for row in list_interviews(db, user, upcoming=True)[:UPCOMING_LIMIT]
    ]
    return to_read(analytics, upcoming)