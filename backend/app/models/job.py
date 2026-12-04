from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.company import Company
from app.models.job_skill import JobSkill


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    company_id: Mapped[int | None] = mapped_column(
        ForeignKey("companies.id", ondelete="SET NULL")
    )
    title: Mapped[str] = mapped_column(String(150))
    description: Mapped[str | None] = mapped_column(Text)
    location: Mapped[str | None] = mapped_column(String(150))
    job_type: Mapped[str | None] = mapped_column(String(50))
    posting_url: Mapped[str | None] = mapped_column(String(500))
    experience_required: Mapped[str | None] = mapped_column(String(100))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    company: Mapped[Company | None] = relationship()
    application: Mapped["Application | None"] = relationship(
        back_populates="job", cascade="all, delete-orphan", uselist=False
    )
    job_skills: Mapped[list[JobSkill]] = relationship(
        cascade="all, delete-orphan", lazy="selectin"
    )