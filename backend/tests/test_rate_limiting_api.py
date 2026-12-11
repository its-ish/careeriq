PASSWORD = "StrongPass123"
OWNER = "owner@example.com"
NEW_PASSWORD = "BrandNewPass456"


def register(client, email=OWNER):
    client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": PASSWORD},
    )


def login(client, email=OWNER, password=PASSWORD):
    return client.post("/api/auth/login", data={"username": email, "password": password})


def wrong_logins(client, count, email=OWNER):
    return [login(client, email, "WrongPassword1").status_code for _ in range(count)]


def make_headers(client, email=OWNER):
    register(client, email)
    token = login(client, email).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def change(client, headers, current, new=NEW_PASSWORD):
    return client.post(
        "/api/auth/change-password",
        json={"current_password": current, "new_password": new},
        headers=headers,
    )


def delete(client, headers, password):
    return client.post("/api/auth/delete-account", json={"password": password}, headers=headers)


def test_five_wrong_passwords_are_allowed_and_the_sixth_attempt_is_blocked(client):
    register(client)

    assert wrong_logins(client, 5) == [401] * 5
    response = login(client, password="WrongPassword1")

    assert response.status_code == 429
    assert int(response.headers["retry-after"]) > 0
    assert response.json()["detail"].startswith("Too many failed attempts")


def test_the_correct_password_is_also_refused_while_locked(client):
    register(client)
    wrong_logins(client, 5)

    assert login(client).status_code == 429


def test_unknown_emails_are_throttled_the_same_way(client):
    assert wrong_logins(client, 5, "nobody@example.com") == [401] * 5

    response = login(client, "nobody@example.com", "WrongPassword1")

    assert response.status_code == 429
    assert response.json()["detail"].startswith("Too many failed attempts")


def test_locking_one_account_does_not_block_other_accounts(client):
    register(client)
    register(client, "other@example.com")
    wrong_logins(client, 5)

    assert login(client).status_code == 429
    assert login(client, "other@example.com").status_code == 200


def test_a_successful_login_resets_the_counter(client):
    register(client)
    assert wrong_logins(client, 4) == [401] * 4

    assert login(client).status_code == 200

    assert wrong_logins(client, 5) == [401] * 5


def test_one_address_cannot_try_many_accounts(client):
    register(client)
    statuses = [login(client, f"nobody{number}@example.com", "WrongPassword1").status_code for number in range(20)]

    assert statuses == [401] * 20
    assert login(client).status_code == 429


def test_change_password_attempts_are_limited(client):
    headers = make_headers(client)

    statuses = [change(client, headers, "WrongPassword1").status_code for _ in range(5)]

    assert statuses == [400] * 5
    response = change(client, headers, PASSWORD)
    assert response.status_code == 429
    assert response.json()["detail"].startswith("Too many failed attempts")
    assert login(client, password=PASSWORD).status_code == 200


def test_wrong_passwords_for_change_and_delete_share_one_budget(client):
    headers = make_headers(client)

    assert [change(client, headers, "WrongPassword1").status_code for _ in range(3)] == [400] * 3
    assert [delete(client, headers, "WrongPassword1").status_code for _ in range(2)] == [400] * 2

    assert delete(client, headers, PASSWORD).status_code == 429
    assert login(client).status_code == 200


def test_a_successful_password_change_resets_the_budget(client):
    headers = make_headers(client)
    assert [change(client, headers, "WrongPassword1").status_code for _ in range(4)] == [400] * 4

    assert change(client, headers, PASSWORD).status_code == 204

    statuses = [
        change(client, headers, "WrongPassword1", "AnotherNewPass789").status_code
        for _ in range(5)
    ]
    assert statuses == [400] * 5


def test_the_password_check_budget_is_per_user(client):
    first = make_headers(client)
    second = make_headers(client, "other@example.com")
    for _ in range(5):
        change(client, first, "WrongPassword1")

    assert change(client, first, PASSWORD).status_code == 429
    assert change(client, second, "WrongPassword1").status_code == 400