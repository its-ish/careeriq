from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.skill import Skill


class SkillRecommendation(Base):
    __tablename__ = "skill_recommendations"
    __table_args__ = (
        UniqueConstraint(
            "user_id", "job_id", "skill_id", name="uq_recommendation_user_job_skill"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    job_id: Mapped[int] = mapped_column(
        ForeignKey("jobs.id", ondelete="CASCADE"), index=True
    )
    skill_id: Mapped[int] = mapped_column(ForeignKey("skills.id", ondelete="CASCADE"))
    priority: Mapped[str] = mapped_column(String(10))
    progress: Mapped[str] = mapped_column(String(20), default="not_started")

    skill: Mapped[Skill] = relationship(lazy="joined")