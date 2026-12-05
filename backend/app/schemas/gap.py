from pydantic import BaseModel, ConfigDict

NOTICE = (
    "Skill relations and priorities come from simple rules, not career advice. "
    "Skills are matched against our fixed skills list, so a skill shown as missing "
    "may still appear on your resume in other words."
)


class GapItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    category: str
    is_required: bool
    status: str
    priority: str | None
    related_skills_you_have: list[str]
    other_jobs_requesting: int


class PlanStepRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order: int
    skill: str
    priority: str
    advice: str


class GapRead(BaseModel):
    match_id: int
    matched: list[GapItemRead]
    partial: list[GapItemRead]
    missing: list[GapItemRead]
    plan: list[PlanStepRead]
    notice: str = NOTICE