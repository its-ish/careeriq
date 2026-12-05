from typing import Literal

from pydantic import BaseModel, Field

Progress = Literal["not_started", "in_progress", "done"]

NOTICE = (
    "Links point to free resources from official or well-known sources, but some offer "
    "paid extras and pages can change. The learning path is a suggested order, not a "
    "guarantee of job readiness."
)


class ResourceLinkRead(BaseModel):
    title: str
    url: str
    level: str
    note: str


class RoadmapItemRead(BaseModel):
    order: int
    skill: str
    priority: str
    advice: str
    path: list[str]
    resources: list[ResourceLinkRead]
    has_curated_resources: bool
    progress: Progress


class RoadmapRead(BaseModel):
    match_id: int
    items: list[RoadmapItemRead]
    completed: int
    total: int
    notice: str = NOTICE


class ProgressUpdate(BaseModel):
    skill: str = Field(min_length=1, max_length=100)
    progress: Progress