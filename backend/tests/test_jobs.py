from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import JobSkill

DESCRIPTION = (
    "We need 3 years of experience.\nRequirements\nPython\nFastAPI\n"
    "Nice to have\nDocker\n"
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


def create_job(client, headers, description=None):
    body = {"company_name": "Acme", "job_title": "Developer"}
    if description:
        body["job_description"] = description
    return client.post("/api/applications", json=body, headers=headers).json()["job_id"]


def analyze(client, headers, job_id, description=None):
    return client.post(
        "/api/jobs/analyze",
        json={"job_id": job_id, "description": description},
        headers=headers,
    )


def test_analyze_requires_login(client):
    assert client.post("/api/jobs/analyze", json={"job_id": 1}).status_code == 401


def test_analyze_saves_skills_with_required_flags(client):
    headers = make_headers(client)
    job_id = create_job(client, headers)

    response = analyze(client, headers, job_id, DESCRIPTION)

    assert response.status_code == 200
    body = response.json()
    flags = {skill["name"]: skill["is_required"] for skill in body["skills"]}
    assert flags == {"Python": True, "FastAPI": True, "Docker": False}
    assert body["years_of_experience"] == 3


def test_analyze_uses_the_saved_description_when_none_is_sent(client):
    headers = make_headers(client)
    job_id = create_job(client, headers, "We use Python.")

    response = analyze(client, headers, job_id)

    assert [skill["name"] for skill in response.json()["skills"]] == ["Python"]


def test_reanalysing_replaces_the_old_skills(client, test_engine):
    headers = make_headers(client)
    job_id = create_job(client, headers)
    analyze(client, headers, job_id, "We use Python and Docker.")

    response = analyze(client, headers, job_id, "We use SQL.")

    assert [skill["name"] for skill in response.json()["skills"]] == ["SQL"]
    with Session(test_engine) as db:
        assert len(db.scalars(select(JobSkill)).all()) == 1


def test_saved_skills_can_be_read_back(client):
    headers = make_headers(client)
    job_id = create_job(client, headers)
    analyze(client, headers, job_id, DESCRIPTION)

    response = client.get(f"/api/jobs/{job_id}/skills", headers=headers)

    assert response.status_code == 200
    assert len(response.json()["skills"]) == 3


def test_cannot_analyze_another_users_job(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    job_id = create_job(client, owner)

    assert analyze(client, other, job_id, DESCRIPTION).status_code == 404
    assert client.get(f"/api/jobs/{job_id}/skills", headers=other).status_code == 404


def test_deleting_the_application_removes_its_job_skills(client, test_engine):
    headers = make_headers(client)
    job_id = create_job(client, headers)
    analyze(client, headers, job_id, DESCRIPTION)
    application_id = client.get("/api/applications", headers=headers).json()["items"][0]["id"]

    client.delete(f"/api/applications/{application_id}", headers=headers)

    with Session(test_engine) as db:
        assert db.scalars(select(JobSkill)).all() == []