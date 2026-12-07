from pydantic import BaseModel

from app.schemas.interview_schedule import InterviewRead

NOTICE = (
    "These figures describe your own applications only. Percentages come with the counts "
    "behind them and a plausible range, because small samples are unreliable. A skill "
    "appearing in applications that reached an interview does not mean it caused that "
    "outcome. Where and when you apply, and how well each application was written, matter too."
)

DEFINITIONS = {
    "submitted": "An application that has been in any status other than Wishlist.",
    "interview": "A submitted application that ever reached Interview or Offer Received.",
    "shortlisted": "A submitted application that was ever Shortlisted.",
    "rejected": "A submitted application that was ever Rejected.",
}


class RateRead(BaseModel):
    count: int
    total: int
    rate: float | None
    low: float | None
    high: float | None


class StatusCount(BaseModel):
    status: str
    count: int


class MonthCount(BaseModel):
    month: str
    count: int


class CompanyStatRead(BaseModel):
    company: str
    applications: int
    interviews: int
    rejections: int


class SkillCount(BaseModel):
    skill: str
    applications: int


class SkillOutcomeRead(BaseModel):
    skill: str
    applications: int
    shortlisted: RateRead
    interview: RateRead


class GroupOutcomeRead(BaseModel):
    name: str
    applications: int
    interview: RateRead


class AnalyticsRead(BaseModel):
    total: int
    submitted: int
    by_status: list[StatusCount]
    interview_rate: RateRead
    shortlist_rate: RateRead
    rejection_rate: RateRead
    monthly: list[MonthCount]
    without_date: int
    companies: list[CompanyStatRead]
    top_skills: list[SkillCount]
    insights_available: bool
    min_applications: int
    min_per_group: int
    skill_outcomes: list[SkillOutcomeRead]
    job_type_outcomes: list[GroupOutcomeRead]
    upcoming_interviews: list[InterviewRead]
    definitions: dict[str, str] = DEFINITIONS
    notice: str = NOTICE