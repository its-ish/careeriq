from fastapi import FastAPI
from pydantic import BaseModel

from app.core.config import get_settings


class HealthResponse(BaseModel):
    status: str
    service: str


settings = get_settings()

app = FastAPI(title=settings.app_name, version="0.1.0")


@app.get("/api/health", response_model=HealthResponse)
def health_check():
    return HealthResponse(status="ok", service="careeriq-api")