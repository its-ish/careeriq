from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser
from app.db.session import get_db
from app.schemas.interview_schedule import InterviewCreate, InterviewRead
from app.services import interviews as service

router = APIRouter(prefix="/api", tags=["interview schedule"])

DbSession = Annotated[Session, Depends(get_db)]


@router.post(
    "/applications/{application_id}/interviews",
    response_model=InterviewRead,
    status_code=status.HTTP_201_CREATED,
)
def add_interview(
    application_id: int, data: InterviewCreate, db: DbSession, current_user: CurrentUser
):
    try:
        row = service.create_interview(db, current_user, application_id, data)
    except service.InterviewError as error:
        raise HTTPException(error.status_code, error.message)
    return service.to_read(row)


@router.get("/interviews", response_model=list[InterviewRead])
def list_interviews(
    db: DbSession,
    current_user: CurrentUser,
    upcoming: Annotated[bool, Query()] = False,
):
    return [service.to_read(row) for row in service.list_interviews(db, current_user, upcoming)]


@router.delete("/interviews/{interview_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_interview(interview_id: int, db: DbSession, current_user: CurrentUser):
    try:
        service.delete_interview(db, current_user, interview_id)
    except service.InterviewError as error:
        raise HTTPException(error.status_code, error.message)