from dataclasses import dataclass

from sklearn.metrics.pairwise import cosine_similarity

from app.services.embeddings import embed

MAX_WORDS = 100
TOP_MATCHES = 3


@dataclass(frozen=True)
class ChunkMatch:
    job_text: str
    resume_text: str
    score: float


@dataclass(frozen=True)
class SkillCoverage:
    required_matched: list[str]
    required_missing: list[str]
    preferred_matched: list[str]
    preferred_missing: list[str]
    coverage: float | None


@dataclass(frozen=True)
class MatchReport:
    semantic_similarity: float | None
    coverage: SkillCoverage
    top_matches: list[ChunkMatch]


def split_into_chunks(text: str, max_words: int = MAX_WORDS) -> list[str]:
    pieces = []
    for line in text.splitlines():
        words = line.split()
        for start in range(0, len(words), max_words):
            pieces.append(words[start : start + max_words])

    chunks, current = [], []
    for piece in pieces:
        if current and len(current) + len(piece) > max_words:
            chunks.append(" ".join(current))
            current = []
        current.extend(piece)
    if current:
        chunks.append(" ".join(current))
    return chunks


def semantic_similarity(
    resume_text: str, job_text: str
) -> tuple[float | None, list[ChunkMatch]]:
    resume_chunks = split_into_chunks(resume_text)
    job_chunks = split_into_chunks(job_text)
    if not resume_chunks or not job_chunks:
        return None, []

    scores = cosine_similarity(embed(job_chunks), embed(resume_chunks))
    best_index = scores.argmax(axis=1)
    best_score = scores.max(axis=1)

    matches = [
        ChunkMatch(job_chunks[j], resume_chunks[int(best_index[j])], round(float(best_score[j]), 3))
        for j in range(len(job_chunks))
    ]
    matches.sort(key=lambda match: match.score, reverse=True)
    return round(float(best_score.mean()), 3), matches[:TOP_MATCHES]


def skill_coverage(resume_skills: set[str], job_skills) -> SkillCoverage:
    required = sorted(skill.name for skill in job_skills if skill.is_required)
    preferred = sorted(skill.name for skill in job_skills if not skill.is_required)

    required_matched = [name for name in required if name in resume_skills]
    required_missing = [name for name in required if name not in resume_skills]
    coverage = len(required_matched) / len(required) if required else None
    return SkillCoverage(
        required_matched=required_matched,
        required_missing=required_missing,
        preferred_matched=[name for name in preferred if name in resume_skills],
        preferred_missing=[name for name in preferred if name not in resume_skills],
        coverage=coverage,
    )


def build_match(
    resume_text: str, resume_skills: set[str], job_text: str, job_skills
) -> MatchReport:
    similarity, matches = semantic_similarity(resume_text, job_text)
    return MatchReport(
        semantic_similarity=similarity,
        coverage=skill_coverage(resume_skills, job_skills),
        top_matches=matches,
    )