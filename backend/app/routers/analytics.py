from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser
from app.db.session import get_db
from app.schemas.analytics import AnalyticsRead
from app.services import analytics_reports as service

router = APIRouter(prefix="/api/analytics", tags=["analytics"])

DbSession = Annotated[Session, Depends(get_db)]


@router.get("", response_model=AnalyticsRead)
def read_analytics(db: DbSession, current_user: CurrentUser):
    return service.get_analytics(db, current_user)