from app.services.resume_sections import extract_sections, find_years_of_experience

RESUME = """Jane Doe
Summary
Backend developer.

Education
B.Tech in Computer Science, Anna University, 2024
CGPA 8.4

Skills
Python, SQL

Work Experience
Intern, Acme Corp, 2023
Built APIs with FastAPI.
"""


def test_education_section_is_found():
    sections = extract_sections(RESUME)

    assert "Anna University" in sections["education"]
    assert "Python" not in sections["education"]


def test_experience_section_is_found():
    sections = extract_sections(RESUME)

    assert "Acme Corp" in sections["experience"]


def test_missing_sections_return_none():
    sections = extract_sections("Jane Doe\nI like hiking.")

    assert sections == {"education": None, "experience": None}


def test_heading_must_be_a_short_line_on_its_own():
    text = "I completed my education at a great university and loved it."

    assert extract_sections(text)["education"] is None


def test_headings_are_case_and_punctuation_tolerant():
    text = "EDUCATION:\nBSc Physics, 2022\n"

    assert "BSc Physics" in extract_sections(text)["education"]


def test_years_of_experience_are_found():
    assert find_years_of_experience("Developer with 5 years of experience in APIs") == 5


def test_largest_plausible_value_wins():
    text = "3 years experience in Java and 7+ years of professional experience overall"

    assert find_years_of_experience(text) == 7


def test_no_years_phrase_returns_none():
    assert find_years_of_experience("Experienced in Python") is None


def test_implausible_numbers_are_ignored():
    assert find_years_of_experience("99 years of experience") is None