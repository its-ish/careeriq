from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, contains_eager

from app.models import Application, Interview, Job, User
from app.schemas.interview_schedule import InterviewCreate, InterviewRead
from app.services.application import get_application

MAX_LISTED = 200


class InterviewError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def create_interview(
    db: Session, user: User, application_id: int, data: InterviewCreate
) -> Interview:
    application = get_application(db, user, application_id)
    if application is None:
        raise InterviewError(404, "Application not found")
    row = Interview(
        application_id=application.id,
        scheduled_at=data.scheduled_at,
        round_name=data.round_name,
        notes=data.notes,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def list_interviews(db: Session, user: User, upcoming: bool) -> list[Interview]:
    stmt = (
        select(Interview)
        .join(Interview.application)
        .join(Application.job)
        .where(Job.user_id == user.id)
        .options(
            contains_eager(Interview.application)
            .contains_eager(Application.job)
            .joinedload(Job.company)
        )
        .order_by(Interview.scheduled_at, Interview.id)
        .limit(MAX_LISTED)
    )
    if upcoming:
        stmt = stmt.where(Interview.scheduled_at >= datetime.now(timezone.utc))
    return list(db.scalars(stmt).unique())


def get_owned_interview(db: Session, user: User, interview_id: int) -> Interview | None:
    stmt = (
        select(Interview)
        .join(Interview.application)
        .join(Application.job)
        .where(Interview.id == interview_id, Job.user_id == user.id)
    )
    return db.scalar(stmt)


def delete_interview(db: Session, user: User, interview_id: int) -> None:
    row = get_owned_interview(db, user, interview_id)
    if row is None:
        raise InterviewError(404, "Interview not found")
    db.delete(row)
    db.commit()


def to_read(row: Interview) -> InterviewRead:
    job = row.application.job
    return InterviewRead(
        id=row.id,
        application_id=row.application_id,
        job_title=job.title,
        company_name=job.company.name if job.company else None,
        scheduled_at=row.scheduled_at,
        round_name=row.round_name,
        notes=row.notes,
    )