from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SkillRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    category: str


class ResumeSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    file_name: str
    uploaded_at: datetime


class ResumeRead(ResumeSummary):
    extracted_text: str
    education: str | None
    experience: str | None
    skills: list[SkillRead]