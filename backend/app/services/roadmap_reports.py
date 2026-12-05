from dataclasses import asdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Skill, SkillRecommendation, User
from app.schemas.roadmap import ResourceLinkRead, RoadmapItemRead, RoadmapRead
from app.services.gap_reports import build_gap
from app.services.match_reports import get_match
from app.services.roadmap import build_roadmap


class RoadmapError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def _load(db: Session, user: User, match_id: int):
    record = get_match(db, user, match_id)
    if record is None:
        raise RoadmapError(404, "Match not found")
    return record, build_roadmap(build_gap(db, user, match_id))


def _saved_progress(db: Session, user: User, job_id: int) -> dict[str, str]:
    rows = db.scalars(
        select(SkillRecommendation).where(
            SkillRecommendation.user_id == user.id,
            SkillRecommendation.job_id == job_id,
        )
    )
    return {row.skill.name: row.progress for row in rows}


def _to_read(match_id: int, items, progress: dict[str, str]) -> RoadmapRead:
    read_items = [
        RoadmapItemRead(
            order=item.order,
            skill=item.skill,
            priority=item.priority,
            advice=item.advice,
            path=item.path,
            resources=[ResourceLinkRead(**asdict(link)) for link in item.resources],
            has_curated_resources=item.has_curated_resources,
            progress=progress.get(item.skill, "not_started"),
        )
        for item in items
    ]
    completed = sum(1 for item in read_items if item.progress == "done")
    return RoadmapRead(
        match_id=match_id, items=read_items, completed=completed, total=len(read_items)
    )


def get_roadmap(db: Session, user: User, match_id: int) -> RoadmapRead:
    record, items = _load(db, user, match_id)
    return _to_read(match_id, items, _saved_progress(db, user, record.job_id))


def set_progress(
    db: Session, user: User, match_id: int, skill_name: str, progress: str
) -> RoadmapRead:
    record, items = _load(db, user, match_id)
    item = next((entry for entry in items if entry.skill == skill_name), None)
    if item is None:
        raise RoadmapError(404, "That skill is not in this plan")

    skill = db.scalar(select(Skill).where(Skill.name == skill_name))
    row = db.scalar(
        select(SkillRecommendation).where(
            SkillRecommendation.user_id == user.id,
            SkillRecommendation.job_id == record.job_id,
            SkillRecommendation.skill_id == skill.id,
        )
    )
    if row is None:
        db.add(
            SkillRecommendation(
                user_id=user.id,
                job_id=record.job_id,
                skill_id=skill.id,
                priority=item.priority,
                progress=progress,
            )
        )
    else:
        row.progress = progress
        row.priority = item.priority
    db.commit()
    return _to_read(match_id, items, _saved_progress(db, user, record.job_id))