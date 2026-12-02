from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ApplicationStatus, ApplicationStatusHistory

PAYLOAD = {"company_name": "Acme Corp", "job_title": "Backend Developer"}


def make_headers(client, email="owner@example.com"):
    client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": "StrongPass123"},
    )
    response = client.post(
        "/api/auth/login", data={"username": email, "password": "StrongPass123"}
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_applications_require_login(client):
    assert client.post("/api/applications", json=PAYLOAD).status_code == 401
    assert client.get("/api/applications").status_code == 401


def test_create_application_defaults_to_wishlist(client):
    headers = make_headers(client)

    response = client.post("/api/applications", json=PAYLOAD, headers=headers)

    assert response.status_code == 201
    body = response.json()
    assert body["company_name"] == "Acme Corp"
    assert body["job_title"] == "Backend Developer"
    assert body["status"] == "Wishlist"


def test_creating_application_records_status_history(client, test_engine):
    headers = make_headers(client)

    client.post(
        "/api/applications", json={**PAYLOAD, "status": "Applied"}, headers=headers
    )

    with Session(test_engine) as db:
        rows = db.scalars(select(ApplicationStatusHistory)).all()
    assert len(rows) == 1
    assert rows[0].status == ApplicationStatus.APPLIED


def test_invalid_url_is_rejected(client):
    headers = make_headers(client)

    response = client.post(
        "/api/applications",
        json={**PAYLOAD, "posting_url": "javascript:alert(1)"},
        headers=headers,
    )

    assert response.status_code == 422


def test_blank_company_is_rejected(client):
    headers = make_headers(client)

    response = client.post(
        "/api/applications", json={**PAYLOAD, "company_name": "   "}, headers=headers
    )

    assert response.status_code == 422


def test_invalid_status_is_rejected(client):
    headers = make_headers(client)

    response = client.post(
        "/api/applications", json={**PAYLOAD, "status": "Hired"}, headers=headers
    )

    assert response.status_code == 422


def test_company_is_reused_ignoring_case(client):
    headers = make_headers(client)
    client.post("/api/applications", json=PAYLOAD, headers=headers)

    response = client.post(
        "/api/applications",
        json={"company_name": "acme corp", "job_title": "Data Analyst"},
        headers=headers,
    )

    assert response.json()["company_name"] == "Acme Corp"


def test_user_only_sees_own_applications(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    client.post("/api/applications", json=PAYLOAD, headers=owner)

    assert client.get("/api/applications", headers=owner).json()["total"] == 1
    assert client.get("/api/applications", headers=other).json()["items"] == []


def test_cannot_read_another_users_application(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    created = client.post("/api/applications", json=PAYLOAD, headers=owner).json()

    response = client.get(f"/api/applications/{created['id']}", headers=other)

    assert response.status_code == 404


def test_get_own_application(client):
    headers = make_headers(client)
    created = client.post("/api/applications", json=PAYLOAD, headers=headers).json()

    response = client.get(f"/api/applications/{created['id']}", headers=headers)

    assert response.status_code == 200
    assert response.json()["id"] == created["id"]

def create_one(client, headers, **extra):
    return client.post(
        "/api/applications", json={**PAYLOAD, **extra}, headers=headers
    ).json()


def test_update_changes_only_sent_fields(client):
    headers = make_headers(client)
    created = create_one(client, headers, location="Chennai")

    response = client.patch(
        f"/api/applications/{created['id']}",
        json={"job_title": "Senior Developer"},
        headers=headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["job_title"] == "Senior Developer"
    assert body["location"] == "Chennai"


def test_null_clears_a_field(client):
    headers = make_headers(client)
    created = create_one(client, headers, notes="remember to follow up")

    response = client.patch(
        f"/api/applications/{created['id']}", json={"notes": None}, headers=headers
    )

    assert response.json()["notes"] is None


def test_status_change_adds_history_but_same_status_does_not(client, test_engine):
    headers = make_headers(client)
    created = create_one(client, headers)
    url = f"/api/applications/{created['id']}"

    client.patch(url, json={"status": "Applied"}, headers=headers)
    client.patch(url, json={"status": "Applied"}, headers=headers)
    client.patch(url, json={"status": "Interview"}, headers=headers)

    with Session(test_engine) as db:
        statuses = [
            row.status
            for row in db.scalars(
                select(ApplicationStatusHistory).order_by(ApplicationStatusHistory.id)
            )
        ]
    assert statuses == [
        ApplicationStatus.WISHLIST,
        ApplicationStatus.APPLIED,
        ApplicationStatus.INTERVIEW,
    ]


def test_cannot_update_another_users_application(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    created = create_one(client, owner)

    response = client.patch(
        f"/api/applications/{created['id']}", json={"notes": "hacked"}, headers=other
    )

    assert response.status_code == 404


def test_update_rejects_invalid_status(client):
    headers = make_headers(client)
    created = create_one(client, headers)

    response = client.patch(
        f"/api/applications/{created['id']}", json={"status": "Hired"}, headers=headers
    )

    assert response.status_code == 422


def test_delete_removes_application(client):
    headers = make_headers(client)
    created = create_one(client, headers)
    url = f"/api/applications/{created['id']}"

    assert client.delete(url, headers=headers).status_code == 204
    assert client.get(url, headers=headers).status_code == 404


def test_cannot_delete_another_users_application(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    created = create_one(client, owner)
    url = f"/api/applications/{created['id']}"

    assert client.delete(url, headers=other).status_code == 404
    assert client.get(url, headers=owner).status_code == 200


def test_filter_by_status(client):
    headers = make_headers(client)
    create_one(client, headers, status="Applied")
    create_one(client, headers, company_name="Beta", status="Rejected")

    body = client.get("/api/applications?status=Applied", headers=headers).json()

    assert body["total"] == 1
    assert body["items"][0]["status"] == "Applied"


def test_search_matches_company_or_title_ignoring_case(client):
    headers = make_headers(client)
    create_one(client, headers, company_name="Zoho", job_title="Python Developer")
    create_one(client, headers, company_name="Beta", job_title="Tester")

    by_company = client.get("/api/applications?search=zoho", headers=headers).json()
    by_title = client.get("/api/applications?search=PYTHON", headers=headers).json()

    assert by_company["total"] == 1
    assert by_title["total"] == 1
    assert client.get("/api/applications?search=nothing", headers=headers).json()["total"] == 0


def test_percent_sign_is_searched_literally(client):
    headers = make_headers(client)
    create_one(client, headers)

    body = client.get("/api/applications?search=%25", headers=headers).json()

    assert body["total"] == 0


def test_pagination(client):
    headers = make_headers(client)
    for number in range(5):
        create_one(client, headers, job_title=f"Role {number}")

    first = client.get("/api/applications?limit=2&offset=0", headers=headers).json()
    last = client.get("/api/applications?limit=2&offset=4", headers=headers).json()

    assert first["total"] == 5
    assert len(first["items"]) == 2
    assert len(last["items"]) == 1


def test_invalid_pagination_is_rejected(client):
    headers = make_headers(client)

    assert client.get("/api/applications?limit=0", headers=headers).status_code == 422
    assert client.get("/api/applications?limit=1000", headers=headers).status_code == 422


def test_search_does_not_leak_other_users_data(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    create_one(client, owner, company_name="Secret Corp")

    body = client.get("/api/applications?search=secret", headers=other).json()

    assert body["total"] == 0