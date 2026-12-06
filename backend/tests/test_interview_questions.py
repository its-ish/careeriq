from app.data.interview_questions import HR, TECHNICAL
from app.data.skills import SKILLS
from app.services.job_analysis import RequiredSkill
from app.services.interview_questions import generate_questions


def skill(name, required=True):
    return RequiredSkill(name, "Category", required)


def of(questions, category):
    return [question for question in questions if question.category == category]


def test_bank_skills_are_known_skills():
    known = {name for name, _category, _aliases in SKILLS}

    assert set(TECHNICAL) <= known


def test_each_bank_skill_has_one_question_per_difficulty():
    for name, entries in TECHNICAL.items():
        assert sorted(level for level, _text in entries) == ["easy", "hard", "medium"], name


def test_technical_bank_questions_end_with_a_question_mark():
    for name, entries in TECHNICAL.items():
        assert all(text.endswith("?") for _level, text in entries), name


def test_no_duplicate_texts_in_the_data():
    texts = [text for entries in TECHNICAL.values() for _level, text in entries]
    texts += [text for _level, text in HR]

    assert len(texts) == len(set(texts))


def test_bank_skill_gets_its_curated_questions():
    questions = of(generate_questions([skill("Docker")], set()), "technical")

    assert [question.text for question in questions] == [text for _level, text in TECHNICAL["Docker"]]
    assert {question.source for question in questions} == {"bank"}


def test_skill_without_a_bank_gets_template_questions():
    questions = of(generate_questions([skill("Terraform")], set()), "technical")

    assert len(questions) == 3
    assert all("Terraform" in question.text for question in questions)
    assert {question.source for question in questions} == {"template"}


def test_required_skills_come_before_preferred():
    questions = of(
        generate_questions([skill("Terraform", False), skill("Docker")], set()), "technical"
    )
    order = []
    for question in questions:
        if question.skill not in order:
            order.append(question.skill)

    assert order == ["Docker", "Terraform"]


def test_resume_skill_gets_resume_questions():
    questions = of(generate_questions([skill("Docker")], {"Docker"}), "resume")

    assert len(questions) == 2
    assert all(question.text.startswith("Your resume lists Docker") for question in questions)


def test_missing_required_skill_gets_a_gap_question():
    questions = of(generate_questions([skill("Docker")], set()), "resume")

    assert len(questions) == 1
    assert "not on your resume" in questions[0].text
    assert questions[0].skill == "Docker"


def test_missing_preferred_skill_gets_no_gap_question():
    questions = of(generate_questions([skill("Docker", False)], set()), "resume")

    assert questions == []


def test_hr_questions_are_always_included():
    questions = of(generate_questions([skill("Docker")], set()), "hr")

    assert len(questions) == len(HR)
    assert all(question.skill is None for question in questions)


def test_job_without_skills_gets_only_hr_questions():
    questions = generate_questions([], set())

    assert {question.category for question in questions} == {"hr"}


def test_questions_for_a_skill_go_from_easy_to_hard():
    questions = of(generate_questions([skill("Python")], set()), "technical")

    assert [question.difficulty for question in questions] == ["easy", "medium", "hard"]


def test_output_has_no_duplicate_questions():
    questions = generate_questions(
        [skill("Docker"), skill("Terraform"), skill("Git", False)], {"Docker"}
    )
    texts = [question.text for question in questions]

    assert len(texts) == len(set(texts))


def test_categories_and_difficulties_are_valid():
    questions = generate_questions([skill("Docker"), skill("Terraform")], {"Docker"})

    assert {question.category for question in questions} <= {"technical", "resume", "hr"}
    assert {question.difficulty for question in questions} <= {"easy", "medium", "hard"}


def test_no_resume_means_no_resume_questions():
    questions = generate_questions([skill("Docker")], None)

    assert of(questions, "resume") == []
    assert of(questions, "technical") != []