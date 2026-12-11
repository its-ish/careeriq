def test_api_responses_carry_the_hardening_headers(client):
    response = client.get("/api/health")

    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "no-referrer"
    assert response.headers["content-security-policy"] == "default-src 'none'; frame-ancestors 'none'"
    assert response.headers["cache-control"] == "no-store"


def test_error_responses_carry_them_too(client):
    unauthorised = client.get("/api/auth/me")
    missing = client.get("/api/does-not-exist")

    for response in (unauthorised, missing):
        assert response.headers["x-content-type-options"] == "nosniff"
        assert response.headers["cache-control"] == "no-store"


def test_private_data_is_marked_as_not_cacheable(client):
    client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": "owner@example.com", "password": "StrongPass123"},
    )
    token = client.post(
        "/api/auth/login", data={"username": "owner@example.com", "password": "StrongPass123"}
    ).json()["access_token"]

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"


def test_the_docs_page_still_loads_and_has_no_strict_policy(client):
    response = client.get("/docs")

    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert "content-security-policy" not in response.headers