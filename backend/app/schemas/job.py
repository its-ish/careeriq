from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    job_id: int
    description: str | None = Field(default=None, max_length=20000)


class JobSkillRead(BaseModel):
    name: str
    category: str
    is_required: bool


class JobAnalysisRead(BaseModel):
    job_id: int
    years_of_experience: int | None
    skills: list[JobSkillRead]