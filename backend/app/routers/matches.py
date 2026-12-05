from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser
from app.db.session import get_db
from app.schemas.match import MatchRead, MatchRequest
from app.services import match_reports as service

router = APIRouter(prefix="/api/matches", tags=["matches"])

DbSession = Annotated[Session, Depends(get_db)]


@router.post("", response_model=MatchRead, status_code=status.HTTP_201_CREATED)
def create_match(data: MatchRequest, db: DbSession, current_user: CurrentUser):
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