import re

import pymupdf
import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.main import app
from app.models import (
    Application,
    Interview,
    InterviewQuestion,
    Job,
    MatchRecord,
    Resume,
    SkillRecommendation,
    User,
)

PASSWORD = "StrongPass123"
NEW_PASSWORD = "BrandNewPass456"
FUTURE = "2099-01-01T10:00:00Z"
JOB_TEXT = (
    "We need 3 years of experience.\nRequirements\nPython\nFastAPI\nAWS\n"
    "Nice to have\nDocker\n"
)
RESUME_TEXT = (
    "Jane Doe\nPython developer who built FastAPI services with PostgreSQL "
    "and Docker for several years."
)
PUBLIC = {
    ("POST", "/api/auth/register"),
    ("POST", "/api/auth/login"),
    ("GET", "/api/health"),
}


def make_pdf(text=RESUME_TEXT):
    document = pymupdf.open()
    document.new_page().insert_textbox(pymupdf.Rect(50, 50, 550, 750), text)
    data = document.tobytes()
    document.close()
    return data


def sign_up(client, email):
    response = client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": PASSWORD},
    )
    assert response.status_code == 201
    return log_in(client, email, PASSWORD)


def log_in(client, email, password):
    response = client.post("/api/auth/login", data={"username": email, "password": password})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def table_count(db, model):
    return db.scalar(select(func.count()).select_from(model))


def test_a_whole_user_journey_works_end_to_end_and_deletion_leaves_nothing(client, test_engine):
    headers = sign_up(client, "journey@example.com")

    application = client.post(
        "/api/applications",
        json={
            "company_name": "Acme",
            "job_title": "Developer",
            "status": "Applied",
            "applied_date": "2026-11-01",
            "job_type": "Internship",
            "job_description": JOB_TEXT,
        },
        headers=headers,
    )
    assert application.status_code == 201
    application = application.json()
    job_id = application["job_id"]

    analysis = client.post("/api/jobs/analyze", json={"job_id": job_id}, headers=headers).json()
    flags = {skill["name"]: skill["is_required"] for skill in analysis["skills"]}
    assert flags == {"Python": True, "FastAPI": True, "AWS": True, "Docker": False}
    assert analysis["years_of_experience"] == 3

    resume = client.post(
        "/api/resumes",
        files={"file": ("resume.pdf", make_pdf(), "application/pdf")},
        headers=headers,
    )
    assert resume.status_code == 201
    resume_id = resume.json()["id"]

    match = client.post(
        "/api/matches", json={"resume_id": resume_id, "job_id": job_id}, headers=headers
    )
    assert match.status_code == 201
    match = match.json()
    assert match["required_matched"] == ["FastAPI", "Python"]
    assert match["required_missing"] == ["AWS"]
    assert match["preferred_matched"] == ["Docker"]
    assert match["skill_coverage"] == pytest.approx(2 / 3)
    assert isinstance(match["semantic_similarity"], float)
    assert not any("probab" in key for key in match)

    gap = client.get(f"/api/matches/{match['id']}/gap", headers=headers).json()
    assert [item["name"] for item in gap["missing"]] == ["AWS"]
    assert gap["plan"][0]["skill"] == "AWS"
    assert gap["plan"][0]["priority"] == "high"

    roadmap = client.get(f"/api/matches/{match['id']}/roadmap", headers=headers).json()
    assert [item["skill"] for item in roadmap["items"]] == ["AWS"]
    assert roadmap["items"][0]["has_curated_resources"] is True
    progress = client.patch(
        f"/api/matches/{match['id']}/roadmap/progress",
        json={"skill": "AWS", "progress": "done"},
        headers=headers,
    ).json()
    assert (progress["completed"], progress["total"]) == (1, 1)

    questions = client.get(
        f"/api/jobs/{job_id}/questions?resume_id={resume_id}", headers=headers
    ).json()["questions"]
    assert {question["category"] for question in questions} >= {"technical", "resume", "hr"}
    first_technical = next(q for q in questions if q["category"] == "technical")["text"]
    saved = client.post(
        f"/api/jobs/{job_id}/questions/saved",
        json={"text": first_technical, "resume_id": resume_id},
        headers=headers,
    )
    assert saved.status_code == 201
    saved_list = client.get("/api/questions/saved", headers=headers).json()
    assert saved_list["counts"]["to_practise"] == 1

    interview = client.post(
        f"/api/applications/{application['id']}/interviews",
        json={"scheduled_at": FUTURE, "round_name": "Technical round"},
        headers=headers,
    )
    assert interview.status_code == 201
    upcoming = client.get("/api/interviews?upcoming=true", headers=headers).json()
    assert [item["round_name"] for item in upcoming] == ["Technical round"]

    moved = client.patch(
        f"/api/applications/{application['id']}", json={"status": "Interview"}, headers=headers
    )
    assert moved.status_code == 200

    analytics = client.get("/api/analytics", headers=headers).json()
    assert (analytics["interview_rate"]["count"], analytics["interview_rate"]["total"]) == (1, 1)
    assert {item["status"]: item["count"] for item in analytics["by_status"]}["Interview"] == 1
    assert "Python" in [item["skill"] for item in analytics["top_skills"]]
    assert len(analytics["upcoming_interviews"]) == 1
    assert analytics["insights_available"] is False

    renamed = client.patch("/api/auth/me", json={"full_name": "Renamed User"}, headers=headers)
    assert renamed.json()["full_name"] == "Renamed User"
    changed = client.post(
        "/api/auth/change-password",
        json={"current_password": PASSWORD, "new_password": NEW_PASSWORD},
        headers=headers,
    )
    assert changed.status_code == 204
    log_in(client, "journey@example.com", NEW_PASSWORD)
    old = client.post(
        "/api/auth/login", data={"username": "journey@example.com", "password": PASSWORD}
    )
    assert old.status_code == 401

    deleted = client.post(
        "/api/auth/delete-account", json={"password": NEW_PASSWORD}, headers=headers
    )
    assert deleted.status_code == 204
    gone = client.post(
        "/api/auth/login", data={"username": "journey@example.com", "password": NEW_PASSWORD}
    )
    assert gone.status_code == 401
    assert client.get("/api/auth/me", headers=headers).status_code == 401

    with Session(test_engine) as db:
        for model in (
            User,
            Job,
            Application,
            Interview,
            Resume,
            MatchRecord,
            SkillRecommendation,
            InterviewQuestion,
        ):
            assert table_count(db, model) == 0, model.__name__


def test_another_user_gets_not_found_for_every_id_based_route(client):
    owner = sign_up(client, "owner@example.com")
    other = sign_up(client, "other@example.com")

    application = client.post(
        "/api/applications",
        json={"company_name": "Acme", "job_title": "Developer", "job_description": JOB_TEXT},
        headers=owner,
    ).json()
    job_id = application["job_id"]
    client.post("/api/jobs/analyze", json={"job_id": job_id}, headers=owner)
    resume_id = client.post(
        "/api/resumes",
        files={"file": ("resume.pdf", make_pdf(), "application/pdf")},
        headers=owner,
    ).json()["id"]
    match_id = client.post(
        "/api/matches", json={"resume_id": resume_id, "job_id": job_id}, headers=owner
    ).json()["id"]
    questions = client.get(f"/api/jobs/{job_id}/questions", headers=owner).json()["questions"]
    question_text = questions[0]["text"]
    saved_id = client.post(
        f"/api/jobs/{job_id}/questions/saved", json={"text": question_text}, headers=owner
    ).json()["id"]
    interview_id = client.post(
        f"/api/applications/{application['id']}/interviews",
        json={"scheduled_at": FUTURE, "round_name": "HR round"},
        headers=owner,
    ).json()["id"]

    attempts = [
        ("GET", f"/api/applications/{application['id']}", None),
        ("PATCH", f"/api/applications/{application['id']}", {"notes": "hacked"}),
        ("DELETE", f"/api/applications/{application['id']}", None),
        (
            "POST",
            f"/api/applications/{application['id']}/interviews",
            {"scheduled_at": FUTURE, "round_name": "hacked"},
        ),
        ("DELETE", f"/api/interviews/{interview_id}", None),
        ("GET", f"/api/resumes/{resume_id}", None),
        ("DELETE", f"/api/resumes/{resume_id}", None),
        ("POST", "/api/jobs/analyze", {"job_id": job_id}),
        ("GET", f"/api/jobs/{job_id}/skills", None),
        ("GET", f"/api/jobs/{job_id}/questions", None),
        ("POST", f"/api/jobs/{job_id}/questions/saved", {"text": question_text}),
        ("PATCH", f"/api/questions/saved/{saved_id}", {"progress": "practising"}),
        ("DELETE", f"/api/questions/saved/{saved_id}", None),
        ("POST", "/api/matches", {"resume_id": resume_id, "job_id": job_id}),
        ("GET", f"/api/matches/{match_id}", None),
        ("GET", f"/api/matches/{match_id}/gap", None),
        ("GET", f"/api/matches/{match_id}/roadmap", None),
        (
            "PATCH",
            f"/api/matches/{match_id}/roadmap/progress",
            {"skill": "AWS", "progress": "done"},
        ),
    ]

    results = {
        f"{method} {path}": client.request(method, path, json=body, headers=other).status_code
        for method, path, body in attempts
    }

    assert results == {key: 404 for key in results}
    assert client.get(f"/api/applications/{application['id']}", headers=owner).status_code == 200
    assert client.get(f"/api/resumes/{resume_id}", headers=owner).status_code == 200
    assert client.get("/api/questions/saved", headers=owner).json()["items"] != []
    assert client.get("/api/interviews", headers=owner).json() != []


HTTP_METHODS = {"get", "post", "put", "patch", "delete"}


def api_operations():
    schema = app.openapi()
    return [
        (method.upper(), path, operation)
        for path, item in schema["paths"].items()
        if path.startswith("/api")
        for method, operation in item.items()
        if method in HTTP_METHODS
    ]


def test_every_api_route_except_the_public_ones_requires_a_login():
    operations = api_operations()

    unprotected = {
        (method, path) for method, path, operation in operations if not operation.get("security")
    }

    assert len(operations) >= 30
    assert unprotected == PUBLIC


def test_get_routes_reject_requests_without_a_token(client):
    paths = sorted(
        {
            re.sub(r"\{[^}]+\}", "1", path)
            for method, path, _operation in api_operations()
            if method == "GET" and (method, path) not in PUBLIC
        }
    )

    results = {path: client.get(path).status_code for path in paths}

    assert len(paths) >= 10
    assert results == {path: 401 for path in paths}