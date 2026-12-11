from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core import rate_limit
from app.core.deps import CurrentUser
from app.db.session import get_db
from app.schemas.resume import ResumeRead, ResumeSummary
from app.services import resume as service

router = APIRouter(prefix="/api/resumes", tags=["resumes"])

DbSession = Annotated[Session, Depends(get_db)]


async def read_limited(upload: UploadFile) -> bytes:
    chunks = []
    size = 0
    while chunk := await upload.read(64 * 1024):
        size += len(chunk)
        if size > service.MAX_UPLOAD_BYTES:
            raise HTTPException(
                status.HTTP_413_CONTENT_TOO_LARGE, "The file is larger than 5 MB."
            )
        chunks.append(chunk)
    return b"".join(chunks)


@router.post("", response_model=ResumeRead, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: Annotated[UploadFile, File()], db: DbSession, current_user: CurrentUser
):
    rate_limit.enforce(rate_limit.upload_user, f"user:{current_user.id}", "uploads")

    name = file.filename or ""
    if not name.lower().endswith(".pdf"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only .pdf files are accepted.")
    data = await read_limited(file)
    try:
        return service.create_resume(db, current_user, name, data)
    except service.ResumeError as error:
        raise HTTPException(error.status_code, error.message)


@router.get("", response_model=list[ResumeSummary])
def list_resumes(db: DbSession, current_user: CurrentUser):
    return service.list_resumes(db, current_user)


@router.get("/{resume_id}", response_model=ResumeRead)
def read_resume(resume_id: int, db: DbSession, current_user: CurrentUser):
    resume = service.get_resume(db, current_user, resume_id)
    if resume is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Resume not found")
    return resume


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume(resume_id: int, db: DbSession, current_user: CurrentUser):
    resume = service.get_resume(db, current_user, resume_id)
    if resume is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Resume not found")
    service.delete_resume(db, resume)