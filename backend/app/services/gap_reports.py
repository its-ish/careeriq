from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Job, JobSkill, Resume, Skill, User
from app.services.job_analysis import RequiredSkill
from app.services.match_reports import get_match
from app.services.skill_gap import GapAnalysis, analyze_gap


def build_gap(db: Session, user: User, match_id: int) -> GapAnalysis | None:
    record = get_match(db, user, match_id)
    if record is None:
        return None

    resume = db.get(Resume, record.resume_id)
    job = db.get(Job, record.job_id)
    job_skills = [
        RequiredSkill(link.skill.name, link.skill.category, link.is_required)
        for link in job.job_skills
    ]

    demand: dict[str, int] = {}
    names = [skill.name for skill in job_skills]
    if names:
        rows = db.execute(
            select(Skill.name, func.count(func.distinct(JobSkill.job_id)))
            .join(JobSkill, JobSkill.skill_id == Skill.id)
            .join(Job, Job.id == JobSkill.job_id)
            .where(Job.user_id == user.id, Job.id != job.id, Skill.name.in_(names))
            .group_by(Skill.name)
        )
        demand = {name: count for name, count in rows}

    return analyze_gap({skill.name for skill in resume.skills}, job_skills, demand)