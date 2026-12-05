from datetime import datetime

from pydantic import BaseModel

NOTICE = (
    "Similarity is not a hiring probability. It compares the meaning of two texts. "
    "Skill coverage counts only required skills from our fixed skills list."
)


class MatchRequest(BaseModel):
    resume_id: int
    job_id: int


class ChunkMatchRead(BaseModel):
    job_text: str
    resume_text: str
    score: float


class MatchRead(BaseModel):
    id: int
    resume_id: int
    job_id: int
    created_at: datetime
    semantic_similarity: float | None
    skill_coverage: float | None
    required_matched: list[str]
    required_missing: list[str]
    preferred_matched: list[str]
    preferred_missing: list[str]
    top_matches: list[ChunkMatchRead]
    notice: str = NOTICE