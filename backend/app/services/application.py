from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, contains_eager, joinedload

from app.models import (
    Application,
    ApplicationStatus,
    ApplicationStatusHistory,
    Company,
    Job,
    User,
)
from app.schemas.application import ApplicationCreate, ApplicationRead, ApplicationUpdate

def _get_or_create_company(db: Session, user_id: int, name: str) -> Company:
    company = db.scalar(
        select(Company).where(
            Company.user_id == user_id,
            func.lower(Company.name) == name.lower(),
        )
    )
    if company is None:
        company = Company(user_id=user_id, name=name)
        db.add(company)
        db.flush()
    return company


def create_application(db: Session, user: User, data: ApplicationCreate) -> Application:
    company = _get_or_create_company(db, user.id, data.company_name)
    job = Job(
        user_id=user.id,
        company=company,
        title=data.job_title,
        description=data.job_description,
        location=data.location,
        job_type=data.job_type,
        posting_url=data.posting_url,
    )
    application = Application(
        job=job,
        status=data.status,
        applied_date=data.applied_date,
        notes=data.notes,
    )
    application.history.append(ApplicationStatusHistory(status=data.status))
    db.add(application)
    db.commit()
    db.refresh(job)
    db.refresh(application)
    return application


def _owned_applications():
    return (
        select(Application)
        .join(Application.job)
        .options(contains_eager(Application.job).joinedload(Job.company))
    )


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def list_applications(
    db: Session,
    user: User,
    search: str | None = None,
    status: ApplicationStatus | None = None,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[Application], int]:
    conditions = [Job.user_id == user.id]
    if status is not None:
        conditions.append(Application.status == status)

    stmt = _owned_applications().where(*conditions)
    count_stmt = (
        select(func.count(Application.id))
        .select_from(Application)
        .join(Application.job)
        .outerjoin(Job.company)
        .where(*conditions)
    )

    if search and search.strip():
        pattern = f"%{_escape_like(search.strip())}%"
        stmt = stmt.outerjoin(Company, Job.company_id == Company.id)
        search_filter = or_(
            Job.title.ilike(pattern, escape="\\"),
            Company.name.ilike(pattern, escape="\\"),
        )
        stmt = stmt.where(search_filter)
        count_stmt = count_stmt.where(search_filter)

    total = db.scalar(count_stmt) or 0
    stmt = stmt.order_by(Application.id.desc()).limit(limit).offset(offset)
    return list(db.scalars(stmt).unique()), total


def get_application(db: Session, user: User, application_id: int) -> Application | None:
    stmt = _owned_applications().where(
        Application.id == application_id, Job.user_id == user.id
    )
    return db.scalar(stmt)


def update_application(
    db: Session, user: User, application: Application, data: ApplicationUpdate
) -> Application:
    changes = data.model_dump(exclude_unset=True)
    job = application.job

    if "company_name" in changes and changes["company_name"] is not None:
        job.company = _get_or_create_company(db, user.id, changes["company_name"])
    if "job_title" in changes and changes["job_title"] is not None:
        job.title = changes["job_title"]
    for field, attribute in (
        ("job_description", "description"),
        ("location", "location"),
        ("job_type", "job_type"),
        ("posting_url", "posting_url"),
    ):
        if field in changes:
            setattr(job, attribute, changes[field])
    if "applied_date" in changes:
        application.applied_date = changes["applied_date"]
    if "notes" in changes:
        application.notes = changes["notes"]

    new_status = changes.get("status")
    if new_status is not None and new_status != application.status:
        application.status = new_status
        application.history.append(ApplicationStatusHistory(status=new_status))

    db.commit()
    db.refresh(application)
    return application


def delete_application(db: Session, application: Application) -> None:
    db.delete(application.job)
    db.commit()

def to_read(application: Application) -> ApplicationRead:
    job = application.job
    return ApplicationRead(
        id=application.id,
        job_id=job.id,
        company_name=job.company.name if job.company else None,
        job_title=job.title,
        job_description=job.description,
        location=job.location,
        job_type=job.job_type,
        posting_url=job.posting_url,
        status=application.status,
        applied_date=application.applied_date,
        notes=application.notes,
        created_at=job.created_at,
    )