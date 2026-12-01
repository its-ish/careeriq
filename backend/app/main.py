from fastapi import FastAPI
from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    service: str


app = FastAPI(title="CareerIQ API", version="0.1.0")


@app.get("/api/health", response_model=HealthResponse)
def health_check():
    return HealthResponse(status="ok", service="careeriq-api")