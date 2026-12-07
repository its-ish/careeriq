from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Interview

PAST = "2020-01-01T10:00:00Z"
FUTURE = "2099-01-01T10:00:00Z"


def make_headers(client, email="owner@example.com"):
    client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": "StrongPass123"},
    )
    response = client.post(
        "/api/auth/login", data={"username": email, "password": "StrongPass123"}
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def create_application(client, headers):
    body = {"company_name": "Acme", "job_title": "Developer"}
    return client.post("/api/applications", json=body, headers=headers).json()["id"]


def add(client, headers, application_id, when=FUTURE, round_name="Technical round", **extra):
    return client.post(
        f"/api/applications/{application_id}/interviews",
        json={"scheduled_at": when, "round_name": round_name, **extra},
        headers=headers,
    )


def test_interview_endpoints_require_login(client):
    assert client.post(
        "/api/applications/1/interviews", json={"scheduled_at": FUTURE, "round_name": "x"}
    ).status_code == 401
    assert client.get("/api/interviews").status_code == 401
    assert client.delete("/api/interviews/1").status_code == 401


def test_adding_an_interview_returns_it_with_job_details(client):
    headers = make_headers(client)
    application_id = create_application(client, headers)

    response = add(client, headers, application_id, notes="Bring a laptop")

    assert response.status_code == 201
    body = response.json()
    assert body["application_id"] == application_id
    assert body["job_title"] == "Developer"
    assert body["company_name"] == "Acme"
    assert body["round_name"] == "Technical round"
    assert body["notes"] == "Bring a laptop"
    assert datetime.fromisoformat(body["scheduled_at"]) == datetime(
        2099, 1, 1, 10, 0, tzinfo=timezone.utc
    )


def test_time_without_a_timezone_is_rejected(client):
    headers = make_headers(client)
    application_id = create_application(client, headers)

    response = add(client, headers, application_id, when="2099-01-01T10:00:00")

    assert response.status_code == 422


def test_blank_round_name_is_rejected(client):
    headers = make_headers(client)
    application_id = create_application(client, headers)

    assert add(client, headers, application_id, round_name="   ").status_code == 422


def test_overlong_notes_are_rejected(client):
    headers = make_headers(client)
    application_id = create_application(client, headers)

    assert add(client, headers, application_id, notes="x" * 2001).status_code == 422


def test_cannot_add_an_interview_to_another_users_application(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    application_id = create_application(client, owner)

    assert add(client, other, application_id).status_code == 404


def test_interviews_are_listed_in_time_order(client):
    headers = make_headers(client)
    application_id = create_application(client, headers)
    add(client, headers, application_id, "2099-03-01T10:00:00Z", "Second")
    add(client, headers, application_id, "2099-02-01T10:00:00Z", "First")

    rounds = [item["round_name"] for item in client.get("/api/interviews", headers=headers).json()]

    assert rounds == ["First", "Second"]


def test_upcoming_filter_leaves_out_past_interviews(client):
    headers = make_headers(client)
    application_id = create_application(client, headers)
    add(client, headers, application_id, PAST, "Old")
    add(client, headers, application_id, FUTURE, "New")

    everything = client.get("/api/interviews", headers=headers).json()
    upcoming = client.get("/api/interviews?upcoming=true", headers=headers).json()

    assert [item["round_name"] for item in everything] == ["Old", "New"]
    assert [item["round_name"] for item in upcoming] == ["New"]


def test_user_only_sees_own_interviews(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    add(client, owner, create_application(client, owner))

    assert len(client.get("/api/interviews", headers=owner).json()) == 1
    assert client.get("/api/interviews", headers=other).json() == []


def test_deleting_an_interview_removes_it(client):
    headers = make_headers(client)
    application_id = create_application(client, headers)
    interview_id = add(client, headers, application_id).json()["id"]

    assert client.delete(f"/api/interviews/{interview_id}", headers=headers).status_code == 204
    assert client.get("/api/interviews", headers=headers).json() == []


def test_cannot_delete_another_users_interview(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    interview_id = add(client, owner, create_application(client, owner)).json()["id"]

    assert client.delete(f"/api/interviews/{interview_id}", headers=other).status_code == 404
    assert len(client.get("/api/interviews", headers=owner).json()) == 1


def test_deleting_the_application_removes_its_interviews(client, test_engine):
    headers = make_headers(client)
    application_id = create_application(client, headers)
    add(client, headers, application_id)

    client.delete(f"/api/applications/{application_id}", headers=headers)

    with Session(test_engine) as db:
        assert db.scalar(select(func.count(Interview.id))) == 0