from app.services.job_analysis import RequiredSkill
from app.services.matching import (
    build_match,
    semantic_similarity,
    skill_coverage,
    split_into_chunks,
)

JOB = "Looking for a Python backend developer with FastAPI and PostgreSQL experience."
RELATED = "Python developer who built FastAPI services backed by PostgreSQL."
UNRELATED = "Experienced chef who runs a busy restaurant kitchen."


def skill(name, required=True):
    return RequiredSkill(name, "Category", required)


def test_short_text_is_one_chunk():
    assert split_into_chunks("one two three") == ["one two three"]


def test_blank_text_gives_no_chunks():
    assert split_into_chunks("  \n\n ") == []


def test_long_line_is_split_by_words():
    text = " ".join(f"w{number}" for number in range(250))

    chunks = split_into_chunks(text, max_words=100)

    assert [len(chunk.split()) for chunk in chunks] == [100, 100, 50]


def test_short_lines_are_grouped_up_to_the_limit():
    text = "\n".join(["a b c d e"] * 5)

    chunks = split_into_chunks(text, max_words=12)

    assert [len(chunk.split()) for chunk in chunks] == [10, 10, 5]


def test_matched_and_missing_required_skills():
    result = skill_coverage(
        {"Python", "SQL"}, [skill("Python"), skill("Docker"), skill("SQL"), skill("AWS")]
    )

    assert result.required_matched == ["Python", "SQL"]
    assert result.required_missing == ["AWS", "Docker"]
    assert result.coverage == 0.5


def test_preferred_skills_are_reported_separately_and_not_counted():
    result = skill_coverage(
        {"Python", "Docker"}, [skill("Python"), skill("Docker", False), skill("AWS", False)]
    )

    assert result.preferred_matched == ["Docker"]
    assert result.preferred_missing == ["AWS"]
    assert result.coverage == 1.0


def test_no_required_skills_gives_no_coverage():
    assert skill_coverage({"Python"}, [skill("Docker", False)]).coverage is None


def test_all_required_skills_missing_gives_zero():
    assert skill_coverage(set(), [skill("Python"), skill("SQL")]).coverage == 0.0


def test_related_text_scores_higher_than_unrelated():
    related, _ = semantic_similarity(RELATED, JOB)
    unrelated, _ = semantic_similarity(UNRELATED, JOB)

    assert related > unrelated + 0.1


def test_identical_text_scores_near_one():
    score, _ = semantic_similarity(JOB, JOB)

    assert score > 0.99


def test_empty_text_gives_no_score():
    assert semantic_similarity("", JOB) == (None, [])
    assert semantic_similarity(RELATED, "  ") == (None, [])


def test_best_matching_resume_chunk_is_returned():
    resume = f"{UNRELATED}\n{RELATED}"

    _, matches = semantic_similarity(resume, JOB)

    assert matches[0].resume_text == f"{UNRELATED} {RELATED}"
    assert matches[0].job_text == JOB


def test_report_keeps_the_measures_separate():
    report = build_match(RELATED, {"Python"}, JOB, [skill("Python"), skill("Docker")])

    assert report.semantic_similarity is not None
    assert report.coverage.coverage == 0.5
    assert report.coverage.required_missing == ["Docker"]