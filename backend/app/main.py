from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.security_headers import SecurityHeadersMiddleware
from app.routers import (
    analytics,
    applications,
    auth,
    interview,
    interview_schedule,
    jobs,
    matches,
    resumes,
    roadmap,
)


class HealthResponse(BaseModel):
    status: str
    service: str


settings = get_settings()

app = FastAPI(title=settings.app_name, version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
app.add_middleware(SecurityHeadersMiddleware)

app.include_router(auth.router)
app.include_router(applications.router)
app.include_router(resumes.router)
app.include_router(jobs.router)
app.include_router(matches.router)
app.include_router(roadmap.router)
app.include_router(interview.router)
app.include_router(interview_schedule.router)
app.include_router(analytics.router)


@app.get("/api/health", response_model=HealthResponse)
def health_check():
    return HealthResponse(status="ok", service="careeriq-api")