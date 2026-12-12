import re

import pymupdf
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Resume, Skill, User
from app.services.skills import extract_skills
from app.services.resume_sections import extract_sections

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_PAGES = 20
MIN_TEXT_CHARS = 50
MAX_TEXT_CHARS = 100_000


class ResumeError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def safe_file_name(raw_name: str | None) -> str:
    name = (raw_name or "resume.pdf").replace("\\", "/").split("/")[-1]
    name = re.sub(r"[^A-Za-z0-9._ -]", "_", name).strip()
    return (name or "resume.pdf")[:255]


def clean_text(text: str) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_text(data: bytes) -> str:
    if not data.startswith(b"%PDF-"):
        raise ResumeError(400, "The file is not a valid PDF.")
    try:
        document = pymupdf.open(stream=data, filetype="pdf")
    except Exception:
        raise ResumeError(400, "The PDF could not be opened. It may be damaged.")

    try:
        if document.needs_pass:
            raise ResumeError(400, "Password-protected PDFs are not supported.")
        if document.page_count > MAX_PAGES:
            raise ResumeError(400, f"The PDF has more than {MAX_PAGES} pages.")
        pages = []
        collected = 0
        for page in document:
            text = page.get_text()
            pages.append(text)
            collected += len(text)
            if collected >= MAX_TEXT_CHARS:
                break
    except ResumeError:
        raise
    except Exception:
        raise ResumeError(400, "The PDF could not be read. It may be damaged.")
    finally:
        document.close()

    text = clean_text("\n".join(pages))
    if len(text) < MIN_TEXT_CHARS:
        raise ResumeError(
            422,
            "No readable text found. Scanned or image-only PDFs are not supported yet.",
        )
    return text[:MAX_TEXT_CHARS]


def get_or_create_skills(db: Session, extracted) -> list[Skill]:
    names = [skill.name for skill in extracted]
    if not names:
        return []
    existing = {
        skill.name: skill
        for skill in db.scalars(select(Skill).where(Skill.name.in_(names)))
    }
    skills = []
    for item in extracted:
        skill = existing.get(item.name)
        if skill is None:
            skill = Skill(name=item.name, category=item.category)
            db.add(skill)
            existing[item.name] = skill
        skills.append(skill)
    return skills


def create_resume(db: Session, user: User, file_name: str | None, data: bytes) -> Resume:
    text = extract_text(data)
    sections = extract_sections(text)
    resume = Resume(
        user_id=user.id,
        file_name=safe_file_name(file_name),
        extracted_text=text,
        education=sections["education"],
        experience=sections["experience"],
    )
    resume.skills = get_or_create_skills(db, extract_skills(text))
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return resume


def list_resumes(db: Session, user: User) -> list[Resume]:
    stmt = select(Resume).where(Resume.user_id == user.id).order_by(Resume.id.desc())
    return list(db.scalars(stmt))


def get_resume(db: Session, user: User, resume_id: int) -> Resume | None:
    stmt = select(Resume).where(Resume.id == resume_id, Resume.user_id == user.id)
    return db.scalar(stmt)


def delete_resume(db: Session, resume: Resume) -> None:
    db.delete(resume)
    db.commit()