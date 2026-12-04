from app.services.job_analysis import analyze_job_description


def flags(text):
    return {skill.name: skill.is_required for skill in analyze_job_description(text).skills}


def test_skills_are_found_with_categories():
    result = analyze_job_description("We use Python and Docker.")

    assert {(s.name, s.category) for s in result.skills} == {
        ("Python", "Programming Languages"),
        ("Docker", "Cloud and DevOps"),
    }


def test_skills_default_to_required():
    assert flags("Build services with FastAPI.") == {"FastAPI": True}


def test_nice_to_have_sentence_marks_a_skill_preferred():
    assert flags("Python is required. Kubernetes is a nice to have.") == {
        "Python": True,
        "Kubernetes": False,
    }


def test_preferred_heading_covers_following_lines():
    text = "Requirements\nPython\nSQL\nNice to have\nDocker\nAWS\n"

    assert flags(text) == {"Python": True, "SQL": True, "Docker": False, "AWS": False}


def test_requirements_heading_after_preferred_resets_the_block():
    text = "Nice to have\nDocker\nRequirements\nPython\n"

    assert flags(text) == {"Docker": False, "Python": True}


def test_skill_mentioned_as_required_and_preferred_counts_as_required():
    text = "Python is required.\nNice to have\nPython experience with Django."

    assert flags(text)["Python"] is True


def test_years_of_experience_are_found():
    result = analyze_job_description("Looking for 4 years of experience with Java.")

    assert result.years_of_experience == 4


def test_empty_description_gives_nothing():
    result = analyze_job_description("We value teamwork.")

    assert result.skills == []
    assert result.years_of_experience is None