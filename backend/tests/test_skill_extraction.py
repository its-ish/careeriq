from app.data.skills import SKILLS
from app.services.skills import extract_skills


def names(text):
    return [skill.name for skill in extract_skills(text)]


def test_finds_listed_skills():
    found = names("Built REST APIs with Python, FastAPI and PostgreSQL on AWS using Docker.")

    assert {"REST API", "Python", "FastAPI", "PostgreSQL", "AWS", "Docker"} <= set(found)


def test_matching_ignores_case():
    assert set(names("python and DOCKER")) == {"Python", "Docker"}


def test_alias_maps_to_the_canonical_name():
    assert names("Worked with postgres daily") == ["PostgreSQL"]


def test_java_is_not_found_inside_javascript():
    found = names("Wrote JavaScript every day")

    assert "JavaScript" in found
    assert "Java" not in found


def test_longest_match_wins():
    found = names("Administered SQL Server databases")

    assert "SQL Server" in found
    assert "SQL" not in found


def test_each_skill_is_reported_once_in_order_of_appearance():
    assert names("Docker, then Python, python, PYTHON and docker") == ["Docker", "Python"]


def test_unrelated_text_finds_nothing():
    assert names("I enjoy hiking and cooking") == []


def test_common_word_rest_is_not_a_skill():
    assert names("I will handle the rest of the team") == []


def test_multi_word_skill_is_found():
    assert names("Created Power BI dashboards") == ["Power BI"]


def test_skills_carry_their_category():
    assert extract_skills("Python")[0].category == "Programming Languages"


def test_names_with_punctuation_are_found():
    found = names("Experience with Node.js, React and C++")

    assert {"Node.js", "React", "C++"} <= set(found)


def test_skill_list_has_no_duplicate_terms():
    terms = []
    for name, _category, aliases in SKILLS:
        terms.extend(term.lower() for term in (name, *aliases))

    assert len(terms) == len(set(terms))