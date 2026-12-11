from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core import rate_limit
from app.core.deps import CurrentUser
from app.db.session import get_db
from app.schemas.gap import GapItemRead, GapRead, PlanStepRead
from app.schemas.match import MatchRead, MatchRequest
from app.services import gap_reports
from app.services import match_reports as service

router = APIRouter(prefix="/api/matches", tags=["matches"])

DbSession = Annotated[Session, Depends(get_db)]


@router.post("", response_model=MatchRead, status_code=status.HTTP_201_CREATED)
def create_match(data: MatchRequest, db: DbSession, current_user: CurrentUser):
    rate_limit.enforce(rate_limit.match_user, f"user:{current_user.id}", "comparisons")
    try:
        record = service.create_match(db, current_user, data.resume_id, data.job_id)
    except service.MatchError as error:
        raise HTTPException(error.status_code, error.message)
    return service.to_read(record)


@router.get("/{match_id}", response_model=MatchRead)
def read_match(match_id: int, db: DbSession, current_user: CurrentUser):
    record = service.get_match(db, current_user, match_id)
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
    return service.to_read(record)


@router.get("/{match_id}/gap", response_model=GapRead)
def read_gap(match_id: int, db: DbSession, current_user: CurrentUser):
    analysis = gap_reports.build_gap(db, current_user, match_id)
    if analysis is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
    return GapRead(
        match_id=match_id,
        matched=[GapItemRead.model_validate(item) for item in analysis.matched],
        partial=[GapItemRead.model_validate(item) for item in analysis.partial],
        missing=[GapItemRead.model_validate(item) for item in analysis.missing],
        plan=[PlanStepRead.model_validate(step) for step in analysis.plan],
    )