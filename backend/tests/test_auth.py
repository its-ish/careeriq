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