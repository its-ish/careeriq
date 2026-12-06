from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser
from app.db.session import get_db
from app.schemas.interview import (
    ProgressRequest,
    QuestionSetRead,
    SavedListRead,
    SavedQuestionRead,
    SaveRequest,
)
from app.services import question_sets as service

router = APIRouter(prefix="/api", tags=["interview"])

DbSession = Annotated[Session, Depends(get_db)]


@router.get("/jobs/{job_id}/questions", response_model=QuestionSetRead)
def read_questions(
    job_id: int,
    db: DbSession,
    current_user: CurrentUser,
    resume_id: Annotated[int | None, Query()] = None,
):
    try:
        return service.get_question_set(db, current_user, job_id, resume_id)
    except service.QuestionError as error:
        raise HTTPException(error.status_code, error.message)


@router.post(
    "/jobs/{job_id}/questions/saved",
    response_model=SavedQuestionRead,
    status_code=status.HTTP_201_CREATED,
)
def save_question(
    job_id: int,
    data: SaveRequest,
    response: Response,
    db: DbSession,
    current_user: CurrentUser,
):
    try:
        row, created = service.save_question(db, current_user, job_id, data.text, data.resume_id)
    except service.QuestionError as error:
        raise HTTPException(error.status_code, error.message)
    if not created:
        response.status_code = status.HTTP_200_OK
    return service.to_saved_read(row)


@router.get("/questions/saved", response_model=SavedListRead)
def list_saved(
    db: DbSession,
    current_user: CurrentUser,
    job_id: Annotated[int | None, Query()] = None,
):
    rows, counts = service.list_saved(db, current_user, job_id)
    return SavedListRead(items=[service.to_saved_read(row) for row in rows], counts=counts)


@router.patch("/questions/saved/{question_id}", response_model=SavedQuestionRead)
def update_progress(
    question_id: int, data: ProgressRequest, db: DbSession, current_user: CurrentUser
):
    try:
        row = service.update_progress(db, current_user, question_id, data.progress)
    except service.QuestionError as error:
        raise HTTPException(error.status_code, error.message)
    return service.to_saved_read(row)


@router.delete("/questions/saved/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved(question_id: int, db: DbSession, current_user: CurrentUser):
    try:
        service.delete_saved(db, current_user, question_id)
    except service.QuestionError as error:
        raise HTTPException(error.status_code, error.message)