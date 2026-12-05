import pymupdf
import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import MatchRecord

RESUME_TEXT = (
    "Jane Doe\nPython developer who built FastAPI services with PostgreSQL "
    "and Docker for several years."
)
JOB_TEXT = "Requirements\nPython\nFastAPI\nAWS\nNice to have\nDocker\n"


def make_headers(client, email="owner@example.com"):
    client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": "StrongPass123"},
    )
    response = client.post(
        "/api/auth/login", data={"username": email, "password": "StrongPass123"}
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def make_pdf(text=RESUME_TEXT):
    document = pymupdf.open()
    page = document.new_page()
    page.insert_textbox(pymupdf.Rect(50, 50, 550, 750), text)
    data = document.tobytes()
    document.close()
    return data


def upload_resume(client, headers):
    response = client.post(
        "/api/resumes",
        files={"file": ("resume.pdf", make_pdf(), "application/pdf")},
        headers=headers,
    )
    return response.json()["id"]


def create_job(client, headers, description=JOB_TEXT):
    body = {"company_name": "Acme", "job_title": "Developer"}
    if description is not None:
        body["job_description"] = description
    return client.post("/api/applications", json=body, headers=headers).json()


def match(client, headers, resume_id, job_id):
    return client.post(
        "/api/matches",
        json={"resume_id": resume_id, "job_id": job_id},
        headers=headers,
    )


def test_match_requires_login(client):
    response = client.post("/api/matches", json={"resume_id": 1, "job_id": 1})

    assert response.status_code == 401


def test_match_reports_skills_and_similarity(client):
    headers = make_headers(client)
    resume_id = upload_resume(client, headers)
    job = create_job(client, headers)

    response = match(client, headers, resume_id, job["job_id"])

    assert response.status_code == 201
    body = response.json()
    assert body["required_matched"] == ["FastAPI", "Python"]
    assert body["required_missing"] == ["AWS"]
    assert body["preferred_matched"] == ["Docker"]
    assert body["preferred_missing"] == []
    assert body["skill_coverage"] == pytest.approx(2 / 3)
    assert isinstance(body["semantic_similarity"], float)
    assert len(body["top_matches"]) >= 1


def test_job_without_description_is_rejected(client):
    headers = make_headers(client)
    resume_id = upload_resume(client, headers)
    job = create_job(client, headers, description=None)

    response = match(client, headers, resume_id, job["job_id"])

    assert response.status_code == 422


def test_cannot_match_another_users_resume(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    resume_id = upload_resume(client, owner)
    job = create_job(client, other)

    assert match(client, other, resume_id, job["job_id"]).status_code == 404


def test_cannot_match_another_users_job(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    job = create_job(client, owner)
    resume_id = upload_resume(client, other)

    assert match(client, other, resume_id, job["job_id"]).status_code == 404


def test_saved_match_can_be_read_back(client):
    headers = make_headers(client)
    resume_id = upload_resume(client, headers)
    job = create_job(client, headers)
    created = match(client, headers, resume_id, job["job_id"]).json()

    response = client.get(f"/api/matches/{created['id']}", headers=headers)

    assert response.status_code == 200
    assert response.json() == created


def test_cannot_read_another_users_match(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    resume_id = upload_resume(client, owner)
    job = create_job(client, owner)
    created = match(client, owner, resume_id, job["job_id"]).json()

    assert client.get(f"/api/matches/{created['id']}", headers=other).status_code == 404


def test_deleting_the_application_deletes_its_matches(client, test_engine):
    headers = make_headers(client)
    resume_id = upload_resume(client, headers)
    job = create_job(client, headers)
    match(client, headers, resume_id, job["job_id"])

    client.delete(f"/api/applications/{job['id']}", headers=headers)

    with Session(test_engine) as db:
        assert db.scalar(select(func.count(MatchRecord.id))) == 0


def test_job_with_no_known_skills_has_no_coverage(client):
    headers = make_headers(client)
    resume_id = upload_resume(client, headers)
    job = create_job(client, headers, "We value teamwork and a friendly culture.")

    body = match(client, headers, resume_id, job["job_id"]).json()

    assert body["skill_coverage"] is None
    assert body["required_matched"] == []
    assert body["required_missing"] == []
    assert isinstance(body["semantic_similarity"], float)


def test_report_never_claims_a_hiring_probability(client):
    headers = make_headers(client)
    resume_id = upload_resume(client, headers)
    job = create_job(client, headers)

    body = match(client, headers, resume_id, job["job_id"]).json()

    assert not any("probab" in key for key in body)
    assert "not a hiring probability" in body["notice"]