import pymupdf
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import (
    Application,
    ApplicationStatusHistory,
    Company,
    Interview,
    Job,
    Resume,
    Skill,
    User,
    resume_skills,
)

PASSWORD = "StrongPass123"
NEW_PASSWORD = "BrandNewPass456"
RESUME_TEXT = "Jane Doe\nPython developer who built FastAPI services with PostgreSQL and Docker."


def register(client, email="owner@example.com"):
    client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": PASSWORD},
    )


def login(client, email="owner@example.com", password=PASSWORD):
    return client.post("/api/auth/login", data={"username": email, "password": password})


def make_headers(client, email="owner@example.com"):
    register(client, email)
    token = login(client, email).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def change_password(client, headers, current=PASSWORD, new=NEW_PASSWORD):
    return client.post(
        "/api/auth/change-password",
        json={"current_password": current, "new_password": new},
        headers=headers,
    )


def delete_account(client, headers, password=PASSWORD):
    return client.post("/api/auth/delete-account", json={"password": password}, headers=headers)


def seed_data(client, headers):
    application = client.post(
        "/api/applications",
        json={"company_name": "Acme", "job_title": "Developer", "status": "Applied"},
        headers=headers,
    ).json()
    client.post(
        f"/api/applications/{application['id']}/interviews",
        json={"scheduled_at": "2099-01-01T10:00:00Z", "round_name": "HR round"},
        headers=headers,
    )
    document = pymupdf.open()
    document.new_page().insert_textbox(pymupdf.Rect(50, 50, 550, 750), RESUME_TEXT)
    data = document.tobytes()
    document.close()
    client.post(
        "/api/resumes",
        files={"file": ("resume.pdf", data, "application/pdf")},
        headers=headers,
    )


def count(db, model):
    return db.scalar(select(func.count()).select_from(model))


def test_account_endpoints_require_login(client):
    assert client.patch("/api/auth/me", json={"full_name": "X"}).status_code == 401
    assert client.post(
        "/api/auth/change-password",
        json={"current_password": PASSWORD, "new_password": NEW_PASSWORD},
    ).status_code == 401
    assert client.post("/api/auth/delete-account", json={"password": PASSWORD}).status_code == 401


def test_name_can_be_updated_and_is_saved(client):
    headers = make_headers(client)

    response = client.patch("/api/auth/me", json={"full_name": "  New Name "}, headers=headers)

    assert response.status_code == 200
    assert response.json()["full_name"] == "New Name"
    assert client.get("/api/auth/me", headers=headers).json()["full_name"] == "New Name"


def test_blank_name_is_rejected(client):
    headers = make_headers(client)

    response = client.patch("/api/auth/me", json={"full_name": "   "}, headers=headers)

    assert response.status_code == 422


def test_email_cannot_be_changed_through_the_profile_endpoint(client):
    headers = make_headers(client)

    response = client.patch(
        "/api/auth/me",
        json={"full_name": "New Name", "email": "someone-else@example.com"},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["email"] == "owner@example.com"


def test_password_change_works_for_the_next_login(client):
    headers = make_headers(client)

    assert change_password(client, headers).status_code == 204

    assert login(client, password=PASSWORD).status_code == 401
    assert login(client, password=NEW_PASSWORD).status_code == 200


def test_wrong_current_password_is_rejected_and_nothing_changes(client):
    headers = make_headers(client)

    response = change_password(client, headers, current="WrongPassword1")

    assert response.status_code == 400
    assert login(client, password=PASSWORD).status_code == 200


def test_new_password_must_differ_from_the_current_one(client):
    headers = make_headers(client)

    assert change_password(client, headers, new=PASSWORD).status_code == 400


def test_short_new_password_is_rejected(client):
    headers = make_headers(client)

    assert change_password(client, headers, new="short").status_code == 422


def test_account_is_not_deleted_with_the_wrong_password(client):
    headers = make_headers(client)

    assert delete_account(client, headers, password="WrongPassword1").status_code == 400
    assert login(client).status_code == 200


def test_deleted_account_cannot_log_in_and_its_token_stops_working(client):
    headers = make_headers(client)

    assert delete_account(client, headers).status_code == 204

    assert login(client).status_code == 401
    assert client.get("/api/auth/me", headers=headers).status_code == 401


def test_deleting_an_account_removes_only_that_users_data(client, test_engine):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    seed_data(client, owner)
    seed_data(client, other)

    with Session(test_engine) as db:
        before = {
            model: count(db, model)
            for model in (
                User,
                Company,
                Job,
                Application,
                ApplicationStatusHistory,
                Interview,
                Resume,
                resume_skills,
                Skill,
            )
        }

    assert delete_account(client, owner).status_code == 204

    with Session(test_engine) as db:
        assert count(db, User) == 1
        for model in (
            Company,
            Job,
            Application,
            ApplicationStatusHistory,
            Interview,
            Resume,
        ):
            assert count(db, model) == 1, model.__name__
        assert count(db, resume_skills) * 2 == before[resume_skills]
        assert count(db, resume_skills) > 0
        assert count(db, Skill) == before[Skill]
    assert len(client.get("/api/applications", headers=other).json()["items"]) == 1