import pymupdf

SAMPLE_TEXT = (
    "Jane Doe\nPython developer with experience in FastAPI, SQL and Docker.\n"
    "Built REST APIs and deployed them with PostgreSQL."
)


def make_headers(client, email="owner@example.com"):
    client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": "StrongPass123"},
    )
    response = client.post(
        "/api/auth/login", data={"username": email, "password": "StrongPass123"}
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def make_pdf(text=SAMPLE_TEXT):
    document = pymupdf.open()
    page = document.new_page()
    if text:
        page.insert_textbox(pymupdf.Rect(50, 50, 550, 750), text)
    data = document.tobytes()
    document.close()
    return data


def upload(client, headers, data, name="resume.pdf"):
    return client.post(
        "/api/resumes",
        files={"file": (name, data, "application/pdf")},
        headers=headers,
    )


def test_upload_requires_login(client):
    response = client.post(
        "/api/resumes", files={"file": ("resume.pdf", make_pdf(), "application/pdf")}
    )

    assert response.status_code == 401


def test_pdf_text_is_extracted_and_saved(client):
    headers = make_headers(client)

    response = upload(client, headers, make_pdf())

    assert response.status_code == 201
    assert "FastAPI" in response.json()["extracted_text"]


def test_non_pdf_extension_is_rejected(client):
    headers = make_headers(client)

    assert upload(client, headers, make_pdf(), "resume.docx").status_code == 400


def test_fake_pdf_with_pdf_extension_is_rejected(client):
    headers = make_headers(client)

    response = upload(client, headers, b"this is not a pdf at all", "resume.pdf")

    assert response.status_code == 400


def test_image_only_pdf_gives_a_clear_message(client):
    headers = make_headers(client)

    response = upload(client, headers, make_pdf(text=""))

    assert response.status_code == 422
    assert "Scanned" in response.json()["detail"]


def test_oversized_file_is_rejected(client):
    headers = make_headers(client)
    big = b"%PDF-" + b"0" * (5 * 1024 * 1024 + 10)

    assert upload(client, headers, big).status_code == 413


def test_file_name_is_sanitised(client):
    headers = make_headers(client)

    response = upload(client, headers, make_pdf(), "..\\..\\evil<name>.pdf")

    assert response.json()["file_name"] == "evil_name_.pdf"


def test_user_only_sees_own_resumes(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    created = upload(client, owner, make_pdf()).json()

    assert len(client.get("/api/resumes", headers=owner).json()) == 1
    assert client.get("/api/resumes", headers=other).json() == []
    assert client.get(f"/api/resumes/{created['id']}", headers=other).status_code == 404


SKILLS_TEXT = (
    "Software engineer with five years of experience building services with "
    "Python, FastAPI and PostgreSQL. Deployed with Docker on AWS."
)


def test_skills_are_extracted_and_returned(client):
    headers = make_headers(client)

    response = upload(client, headers, make_pdf(SKILLS_TEXT))

    names = {skill["name"] for skill in response.json()["skills"]}
    assert {"Python", "FastAPI", "PostgreSQL", "Docker", "AWS"} <= names


def test_skill_rows_are_shared_between_resumes(client, test_engine):
    from sqlalchemy import func, select
    from sqlalchemy.orm import Session

    from app.models import Skill

    headers = make_headers(client)
    upload(client, headers, make_pdf(SKILLS_TEXT))
    upload(client, headers, make_pdf(SKILLS_TEXT))

    with Session(test_engine) as db:
        count = db.scalar(select(func.count(Skill.id)).where(Skill.name == "Python"))
    assert count == 1


def test_skills_are_part_of_the_resume_detail(client):
    headers = make_headers(client)
    created = upload(client, headers, make_pdf(SKILLS_TEXT)).json()

    detail = client.get(f"/api/resumes/{created['id']}", headers=headers).json()

    assert "Python" in {skill["name"] for skill in detail["skills"]}


def test_education_is_saved_from_a_section(client):
    headers = make_headers(client)
    text = (
        "Jane Doe\nEducation\nB.Tech in Computer Science, Anna University, 2024\n"
        "Skills\nPython, FastAPI, SQL and Docker for building web services.\n"
    )

    body = upload(client, headers, make_pdf(text)).json()

    assert "Anna University" in body["education"]
    assert body["experience"] is None


def test_delete_removes_resume_but_keeps_shared_skills(client, test_engine):
    from sqlalchemy import func, select
    from sqlalchemy.orm import Session

    from app.models import Skill

    headers = make_headers(client)
    created = upload(client, headers, make_pdf(SKILLS_TEXT)).json()
    url = f"/api/resumes/{created['id']}"

    assert client.delete(url, headers=headers).status_code == 204
    assert client.get(url, headers=headers).status_code == 404
    with Session(test_engine) as db:
        assert db.scalar(select(func.count(Skill.id))) > 0


def test_cannot_delete_another_users_resume(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    created = upload(client, owner, make_pdf()).json()
    url = f"/api/resumes/{created['id']}"

    assert client.delete(url, headers=other).status_code == 404
    assert client.get(url, headers=owner).status_code == 200