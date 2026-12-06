from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import InterviewQuestion, Job, Resume, Skill, User
from app.schemas.interview import QuestionRead, QuestionSetRead, SavedQuestionRead
from app.services.interview_questions import generate_questions
from app.services.job_analysis import RequiredSkill
from app.services.job_requirements import get_owned_job

PROGRESS_STATES = ("to_practise", "practising", "confident")


class QuestionError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def _question_set(db: Session, user: User, job_id: int, resume_id: int | None):
    job = get_owned_job(db, user, job_id)
    if job is None:
        raise QuestionError(404, "Job not found")

    resume_skills = None
    if resume_id is not None:
        resume = db.scalar(
            select(Resume).where(Resume.id == resume_id, Resume.user_id == user.id)
        )
        if resume is None:
            raise QuestionError(404, "Resume not found")
        resume_skills = {skill.name for skill in resume.skills}

    job_skills = [
        RequiredSkill(link.skill.name, link.skill.category, link.is_required)
        for link in job.job_skills
    ]
    return job, generate_questions(job_skills, resume_skills)


def _saved_by_text(db: Session, user: User, job_id: int) -> dict[str, InterviewQuestion]:
    rows = db.scalars(
        select(InterviewQuestion).where(
            InterviewQuestion.user_id == user.id, InterviewQuestion.job_id == job_id
        )
    )
    return {row.question_text: row for row in rows}


def get_question_set(
    db: Session, user: User, job_id: int, resume_id: int | None
) -> QuestionSetRead:
    job, questions = _question_set(db, user, job_id, resume_id)
    saved = _saved_by_text(db, user, job_id)

    items = []
    for question in questions:
        row = saved.get(question.text)
        items.append(
            QuestionRead(
                text=question.text,
                category=question.category,
                difficulty=question.difficulty,
                skill=question.skill,
                source=question.source,
                saved=row is not None,
                saved_id=row.id if row else None,
                progress=row.progress if row else None,
            )
        )
    needs_analysis = not job.job_skills and bool(job.description and job.description.strip())
    return QuestionSetRead(job_id=job.id, questions=items, needs_analysis=needs_analysis)


def save_question(
    db: Session, user: User, job_id: int, text: str, resume_id: int | None
) -> tuple[InterviewQuestion, bool]:
    _job, questions = _question_set(db, user, job_id, resume_id)
    match = next((question for question in questions if question.text == text), None)
    if match is None:
        raise QuestionError(422, "That question is not part of this job's question set.")

    existing = _saved_by_text(db, user, job_id).get(text)
    if existing is not None:
        return existing, False

    skill = None
    if match.skill:
        skill = db.scalar(select(Skill).where(Skill.name == match.skill))
    row = InterviewQuestion(
        user_id=user.id,
        job_id=job_id,
        skill_id=skill.id if skill else None,
        question_text=match.text,
        category=match.category,
        difficulty=match.difficulty,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row, True


def _get_owned(db: Session, user: User, question_id: int) -> InterviewQuestion:
    row = db.scalar(
        select(InterviewQuestion).where(
            InterviewQuestion.id == question_id, InterviewQuestion.user_id == user.id
        )
    )
    if row is None:
        raise QuestionError(404, "Saved question not found")
    return row


def update_progress(db: Session, user: User, question_id: int, progress: str):
    row = _get_owned(db, user, question_id)
    row.progress = progress
    db.commit()
    db.refresh(row)
    return row


def delete_saved(db: Session, user: User, question_id: int) -> None:
    db.delete(_get_owned(db, user, question_id))
    db.commit()


def to_saved_read(row: InterviewQuestion) -> SavedQuestionRead:
    company = row.job.company
    return SavedQuestionRead(
        id=row.id,
        job_id=row.job_id,
        job_title=row.job.title,
        company_name=company.name if company else None,
        text=row.question_text,
        category=row.category,
        difficulty=row.difficulty,
        skill=row.skill.name if row.skill else None,
        progress=row.progress,
        created_at=row.created_at,
    )


def list_saved(db: Session, user: User, job_id: int | None):
    stmt = (
        select(InterviewQuestion)
        .where(InterviewQuestion.user_id == user.id)
        .options(joinedload(InterviewQuestion.job).joinedload(Job.company))
        .order_by(InterviewQuestion.id.desc())
    )
    if job_id is not None:
        stmt = stmt.where(InterviewQuestion.job_id == job_id)
    rows = list(db.scalars(stmt).unique())

    counts = {state: 0 for state in PROGRESS_STATES}
    for row in rows:
        counts[row.progress] = counts.get(row.progress, 0) + 1
    return rows, counts