from dataclasses import dataclass

from app.data.interview_questions import (
    GAP_TEMPLATE,
    GENERIC_TEMPLATES,
    HR,
    RESUME_TEMPLATES,
    TECHNICAL,
)

DIFFICULTY_ORDER = {"easy": 0, "medium": 1, "hard": 2}


@dataclass(frozen=True)
class Question:
    text: str
    category: str
    difficulty: str
    skill: str | None
    source: str


def _by_difficulty(entries):
    return sorted(entries, key=lambda entry: DIFFICULTY_ORDER[entry[0]])


def generate_questions(job_skills, resume_skills: set[str] | None) -> list[Question]:
    ordered = sorted(job_skills, key=lambda skill: (not skill.is_required, skill.name))
    technical: list[Question] = []
    resume: list[Question] = []

    for skill in ordered:
        if skill.name in TECHNICAL:
            entries, source = TECHNICAL[skill.name], "bank"
        else:
            entries = [(level, text.format(skill=skill.name)) for level, text in GENERIC_TEMPLATES]
            source = "template"
        for level, text in _by_difficulty(entries):
            technical.append(Question(text, "technical", level, skill.name, source))

        if resume_skills is None:
            continue
        if skill.name in resume_skills:
            for level, text in RESUME_TEMPLATES:
                resume.append(
                    Question(text.format(skill=skill.name), "resume", level, skill.name, "template")
                )
        elif skill.is_required:
            level, text = GAP_TEMPLATE
            resume.append(
                Question(text.format(skill=skill.name), "resume", level, skill.name, "template")
            )

    hr = [Question(text, "hr", level, None, "bank") for level, text in HR]
    return technical + resume + hr