import uuid

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def unique_email():
    return f"test-{uuid.uuid4().hex[:10]}@example.com"


def test_register_creates_user_without_exposing_password():
    email = unique_email()
    response = client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": "StrongPass123"},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == email
    assert "password" not in body
    assert "password_hash" not in body


def test_duplicate_email_is_rejected():
    email = unique_email()
    payload = {"full_name": "Test User", "email": email, "password": "StrongPass123"}
    client.post("/api/auth/register", json=payload)

    response = client.post("/api/auth/register", json=payload)

    assert response.status_code == 409


def test_short_password_is_rejected():
    response = client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": unique_email(), "password": "short"},
    )

    assert response.status_code == 422