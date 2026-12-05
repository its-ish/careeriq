from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser
from app.db.session import get_db
from app.schemas.roadmap import ProgressUpdate, RoadmapRead
from app.services import roadmap_reports as service

router = APIRouter(prefix="/api/matches", tags=["roadmap"])

DbSession = Annotated[Session, Depends(get_db)]


@router.get("/{match_id}/roadmap", response_model=RoadmapRead)
def read_roadmap(match_id: int, db: DbSession, current_user: CurrentUser):
    try:
        return service.get_roadmap(db, current_user, match_id)
    except service.RoadmapError as error:
        raise HTTPException(error.status_code, error.message)


@router.patch("/{match_id}/roadmap/progress", response_model=RoadmapRead)
def update_progress(
    match_id: int, data: ProgressUpdate, db: DbSession, current_user: CurrentUser
):
    try:
        return service.set_progress(db, current_user, match_id, data.skill, data.progress)
    except service.RoadmapError as error:
        raise HTTPException(error.status_code, error.message)