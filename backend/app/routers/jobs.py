from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser
from app.db.session import get_db
from app.schemas.job import AnalyzeRequest, JobAnalysisRead
from app.services import job_requirements as service

router = APIRouter(prefix="/api/jobs", tags=["jobs"])

DbSession = Annotated[Session, Depends(get_db)]


def _owned_or_404(db, user, job_id):
    job = service.get_owned_job(db, user, job_id)
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")
    return job


@router.post("/analyze", response_model=JobAnalysisRead)
def analyze_job(data: AnalyzeRequest, db: DbSession, current_user: CurrentUser):
    job = _owned_or_404(db, current_user, data.job_id)
    return service.to_read(service.analyze_and_save(db, job, data.description))


@router.get("/{job_id}/skills", response_model=JobAnalysisRead)
def read_job_skills(job_id: int, db: DbSession, current_user: CurrentUser):
    return service.to_read(_owned_or_404(db, current_user, job_id))