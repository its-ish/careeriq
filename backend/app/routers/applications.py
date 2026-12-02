from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser
from app.db.session import get_db
from app.schemas.application import ApplicationCreate, ApplicationRead, ApplicationUpdate
from app.services import application as service

router = APIRouter(prefix="/api/applications", tags=["applications"])

DbSession = Annotated[Session, Depends(get_db)]


@router.post("", response_model=ApplicationRead, status_code=status.HTTP_201_CREATED)
def create_application(data: ApplicationCreate, db: DbSession, current_user: CurrentUser):
    application = service.create_application(db, current_user, data)
    return service.to_read(application)


@router.get("", response_model=list[ApplicationRead])
def list_applications(db: DbSession, current_user: CurrentUser):
    return [service.to_read(a) for a in service.list_applications(db, current_user)]


@router.get("/{application_id}", response_model=ApplicationRead)
def read_application(application_id: int, db: DbSession, current_user: CurrentUser):
    application = service.get_application(db, current_user, application_id)
    if application is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found")
    return service.to_read(application)

def _get_owned_or_404(db, current_user, application_id):
    application = service.get_application(db, current_user, application_id)
    if application is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found")
    return application


@router.patch("/{application_id}", response_model=ApplicationRead)
def update_application(
    application_id: int,
    data: ApplicationUpdate,
    db: DbSession,
    current_user: CurrentUser,
):
    application = _get_owned_or_404(db, current_user, application_id)
    updated = service.update_application(db, current_user, application, data)
    return service.to_read(updated)


@router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_application(application_id: int, db: DbSession, current_user: CurrentUser):
    application = _get_owned_or_404(db, current_user, application_id)
    service.delete_application(db, application)