from datetime import date, datetime

from pydantic import BaseModel, Field, field_validator

from app.models import ApplicationStatus


class ApplicationCreate(BaseModel):
    company_name: str = Field(min_length=1, max_length=150)
    job_title: str = Field(min_length=1, max_length=150)
    job_description: str | None = Field(default=None, max_length=20000)
    location: str | None = Field(default=None, max_length=150)
    job_type: str | None = Field(default=None, max_length=50)
    posting_url: str | None = Field(default=None, max_length=500)
    status: ApplicationStatus = ApplicationStatus.WISHLIST
    applied_date: date | None = None
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("company_name", "job_title")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Cannot be blank")
        return value

    @field_validator("posting_url")
    @classmethod
    def check_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if not value.lower().startswith(("http://", "https://")):
            raise ValueError("URL must start with http:// or https://")
        return value


class ApplicationUpdate(BaseModel):
    company_name: str | None = Field(default=None, min_length=1, max_length=150)
    job_title: str | None = Field(default=None, min_length=1, max_length=150)
    job_description: str | None = Field(default=None, max_length=20000)
    location: str | None = Field(default=None, max_length=150)
    job_type: str | None = Field(default=None, max_length=50)
    posting_url: str | None = Field(default=None, max_length=500)
    status: ApplicationStatus | None = None
    applied_date: date | None = None
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("company_name", "job_title")
    @classmethod
    def strip_required_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Cannot be blank")
        return value

    @field_validator("posting_url")
    @classmethod
    def check_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if not value.lower().startswith(("http://", "https://")):
            raise ValueError("URL must start with http:// or https://")
        return value


class ApplicationRead(BaseModel):
    id: int
    job_id: int
    company_name: str | None
    job_title: str
    job_description: str | None
    location: str | None
    job_type: str | None
    posting_url: str | None
    status: ApplicationStatus
    applied_date: date | None
    notes: str | None
    created_at: datetime


class ApplicationPage(BaseModel):
    items: list[ApplicationRead]
    total: int
    limit: int
    offset: int