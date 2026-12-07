from datetime import datetime

from pydantic import AwareDatetime, BaseModel, Field, field_validator


class InterviewCreate(BaseModel):
    scheduled_at: AwareDatetime
    round_name: str = Field(min_length=1, max_length=100)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("round_name")
    @classmethod
    def strip_round_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Cannot be blank")
        return value


class InterviewRead(BaseModel):
    id: int
    application_id: int
    job_title: str
    company_name: str | None
    scheduled_at: datetime
    round_name: str
    notes: str | None