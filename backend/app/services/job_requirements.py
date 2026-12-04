from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Job, JobSkill, User
from app.schemas.job import JobAnalysisRead, JobSkillRead
from app.services.job_analysis import analyze_job_description
from app.services.resume import get_or_create_skills
from app.services.skills import ExtractedSkill


def get_owned_job(db: Session, user: User, job_id: int) -> Job | None:
    return db.scalar(select(Job).where(Job.id == job_id, Job.user_id == user.id))


def to_read(job: Job) -> JobAnalysisRead:
    years = None
    if job.experience_required and job.experience_required.isdigit():
        years = int(job.experience_required)
    skills = sorted(job.job_skills, key=lambda link: link.skill.name)
    return JobAnalysisRead(
        job_id=job.id,
        years_of_experience=years,
        skills=[
            JobSkillRead(
                name=link.skill.name,
                category=link.skill.category,
                is_required=link.is_required,
            )
            for link in skills
        ],
    )


def analyze_and_save(db: Session, job: Job, description: str | None) -> Job:
    if description is not None:
        job.description = description.strip() or None
    analysis = analyze_job_description(job.description or "")

    skills = get_or_create_skills(
        db, [ExtractedSkill(item.name, item.category) for item in analysis.skills]
    )
    required = {item.name: item.is_required for item in analysis.skills}

    job.job_skills.clear()
    db.flush()
    for skill in skills:
        job.job_skills.append(
            JobSkill(skill=skill, is_required=required[skill.name])
        )
    job.experience_required = (
        str(analysis.years_of_experience)
        if analysis.years_of_experience is not None
        else None
    )
    db.commit()
    db.refresh(job)
    return job