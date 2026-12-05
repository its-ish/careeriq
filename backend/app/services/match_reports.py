from dataclasses import asdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import MatchRecord, Resume, User
from app.schemas.match import ChunkMatchRead, MatchRead
from app.services.job_analysis import RequiredSkill
from app.services.job_requirements import analyze_and_save, get_owned_job
from app.services.matching import build_match


class MatchError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def create_match(db: Session, user: User, resume_id: int, job_id: int) -> MatchRecord:
    resume = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == user.id)
    )
    if resume is None:
        raise MatchError(404, "Resume not found")
    job = get_owned_job(db, user, job_id)
    if job is None:
        raise MatchError(404, "Job not found")
    if not (job.description and job.description.strip()):
        raise MatchError(422, "Add a job description to this job first.")

    if not job.job_skills:
        analyze_and_save(db, job, None)

    job_skills = [
        RequiredSkill(link.skill.name, link.skill.category, link.is_required)
        for link in job.job_skills
    ]
    report = build_match(
        resume.extracted_text,
        {skill.name for skill in resume.skills},
        job.description,
        job_skills,
    )

    record = MatchRecord(
        resume_id=resume.id,
        job_id=job.id,
        similarity_score=report.semantic_similarity,
        skill_coverage=report.coverage.coverage,
        details={
            "required_matched": report.coverage.required_matched,
            "required_missing": report.coverage.required_missing,
            "preferred_matched": report.coverage.preferred_matched,
            "preferred_missing": report.coverage.preferred_missing,
            "top_matches": [asdict(match) for match in report.top_matches],
        },
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def get_match(db: Session, user: User, match_id: int) -> MatchRecord | None:
    stmt = (
        select(MatchRecord)
        .join(Resume, MatchRecord.resume_id == Resume.id)
        .where(MatchRecord.id == match_id, Resume.user_id == user.id)
    )
    return db.scalar(stmt)


def to_read(record: MatchRecord) -> MatchRead:
    details = record.details
    return MatchRead(
        id=record.id,
        resume_id=record.resume_id,
        job_id=record.job_id,
        created_at=record.created_at,
        semantic_similarity=record.similarity_score,
        skill_coverage=record.skill_coverage,
        required_matched=details["required_matched"],
        required_missing=details["required_missing"],
        preferred_matched=details["preferred_matched"],
        preferred_missing=details["preferred_missing"],
        top_matches=[ChunkMatchRead(**match) for match in details["top_matches"]],
    )