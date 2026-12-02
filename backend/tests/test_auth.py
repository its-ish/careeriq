import jwt

import jwt as pyjwt
from datetime import datetime, timedelta, timezone

from app.core.config import get_settings

def test_register_creates_user_without_exposing_password(client):
    response = client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": "test@example.com", "password": "StrongPass123"},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "test@example.com"
    assert "password" not in body
    assert "password_hash" not in body


def test_duplicate_email_is_rejected(client):
    payload = {"full_name": "Test User", "email": "test@example.com", "password": "StrongPass123"}
    client.post("/api/auth/register", json=payload)

    response = client.post("/api/auth/register", json=payload)

    assert response.status_code == 409


def test_short_password_is_rejected(client):
    response = client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": "test@example.com", "password": "short"},
    )

    assert response.status_code == 422


REGISTER = {"full_name": "Test User", "email": "test@example.com", "password": "StrongPass123"}


def test_login_returns_valid_token(client):
    client.post("/api/auth/register", json=REGISTER)

    response = client.post(
        "/api/auth/login",
        data={"username": "test@example.com", "password": "StrongPass123"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    settings = get_settings()
    payload = jwt.decode(
        body["access_token"],
        settings.jwt_secret_key.get_secret_value(),
        algorithms=[settings.jwt_algorithm],
    )
    assert payload["sub"].isdigit()


def test_login_with_wrong_password_fails(client):
    client.post("/api/auth/register", json=REGISTER)

    response = client.post(
        "/api/auth/login",
        data={"username": "test@example.com", "password": "WrongPassword1"},
    )

    assert response.status_code == 401


def test_login_with_unknown_email_fails_the_same_way(client):
    response = client.post(
        "/api/auth/login",
        data={"username": "nobody@example.com", "password": "WrongPassword1"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Incorrect email or password"


def login_token(client):
    client.post("/api/auth/register", json=REGISTER)
    response = client.post(
        "/api/auth/login",
        data={"username": "test@example.com", "password": "StrongPass123"},
    )
    return response.json()["access_token"]


def test_me_requires_a_token(client):
    assert client.get("/api/auth/me").status_code == 401


def test_me_returns_current_user(client):
    token = login_token(client)

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.json()["email"] == "test@example.com"
    assert "password_hash" not in response.json()


def test_me_rejects_tampered_token(client):
    token = login_token(client)

    response = client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {token}x"}
    )

    assert response.status_code == 401


def test_me_rejects_expired_token(client):
    login_token(client)
    settings = get_settings()
    expired = pyjwt.encode(
        {"sub": "1", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired}"})

    assert response.status_code == 401