PASSWORD = "StrongPass123"


def register(client, email):
    return client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": PASSWORD},
    )


def make_headers(client, email="owner@example.com"):
    register(client, email)
    token = client.post(
        "/api/auth/login", data={"username": email, "password": PASSWORD}
    ).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def bad_upload(client, headers):
    return client.post(
        "/api/resumes",
        files={"file": ("notes.txt", b"not a pdf", "text/plain")},
        headers=headers,
    )


def bad_match(client, headers):
    return client.post(
        "/api/matches", json={"resume_id": 999, "job_id": 999}, headers=headers
    )


def test_registration_is_limited_per_address(client):
    statuses = [register(client, f"user{number}@example.com").status_code for number in range(10)]

    assert statuses == [201] * 10
    response = register(client, "user10@example.com")
    assert response.status_code == 429
    assert response.json()["detail"].startswith("Too many sign-up attempts")
    assert int(response.headers["retry-after"]) > 0


def test_repeated_attempts_with_the_same_email_also_count(client):
    statuses = [register(client, "same@example.com").status_code for _ in range(10)]

    assert statuses == [201] + [409] * 9
    assert register(client, "same@example.com").status_code == 429


def test_input_that_fails_validation_does_not_use_up_the_budget(client):
    invalid = [
        client.post(
            "/api/auth/register",
            json={"full_name": "Test User", "email": "x@example.com", "password": "short"},
        ).status_code
        for _ in range(12)
    ]

    assert invalid == [422] * 12
    assert register(client, "valid@example.com").status_code == 201


def test_uploads_are_limited_per_user_even_when_the_file_is_invalid(client):
    headers = make_headers(client)

    statuses = [bad_upload(client, headers).status_code for _ in range(20)]

    assert statuses == [400] * 20
    response = bad_upload(client, headers)
    assert response.status_code == 429
    assert response.json()["detail"].startswith("Too many uploads")


def test_one_users_uploads_do_not_use_up_another_users_budget(client):
    first = make_headers(client, "first@example.com")
    second = make_headers(client, "second@example.com")
    for _ in range(20):
        bad_upload(client, first)

    assert bad_upload(client, first).status_code == 429
    assert bad_upload(client, second).status_code == 400


def test_matching_is_limited_per_user(client):
    headers = make_headers(client)

    statuses = [bad_match(client, headers).status_code for _ in range(60)]

    assert statuses == [404] * 60
    response = bad_match(client, headers)
    assert response.status_code == 429
    assert response.json()["detail"].startswith("Too many comparisons")