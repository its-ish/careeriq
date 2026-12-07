import pytest


def make_headers(client, email="owner@example.com"):
    client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": "StrongPass123"},
    )
    response = client.post(
        "/api/auth/login", data={"username": email, "password": "StrongPass123"}
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def create(
    client,
    headers,
    status="Applied",
    applied="2026-11-01",
    company="Acme",
    description=None,
    job_type=None,
):
    body = {"company_name": company, "job_title": "Developer", "status": status}
    if applied:
        body["applied_date"] = applied
    if description:
        body["job_description"] = description
    if job_type:
        body["job_type"] = job_type
    return client.post("/api/applications", json=body, headers=headers).json()


def analyze(client, headers, application):
    client.post("/api/jobs/analyze", json={"job_id": application["job_id"]}, headers=headers)


def move(client, headers, application, status):
    client.patch(
        f"/api/applications/{application['id']}", json={"status": status}, headers=headers
    )


def fetch(client, headers):
    response = client.get("/api/analytics", headers=headers)
    assert response.status_code == 200
    return response.json()


def seed_internships(client, headers, count, interviews):
    for number in range(count):
        status = "Interview" if number < interviews else "Applied"
        application = create(
            client,
            headers,
            status=status,
            description="Requirements\nPython\n",
            job_type="internship" if number % 2 == 0 else " Internship ",
        )
        analyze(client, headers, application)


def test_analytics_requires_login(client):
    assert client.get("/api/analytics").status_code == 401


def test_empty_account_gives_empty_analytics(client):
    headers = make_headers(client)

    body = fetch(client, headers)

    assert body["total"] == 0
    assert body["submitted"] == 0
    assert body["interview_rate"] == {
        "count": 0,
        "total": 0,
        "rate": None,
        "low": None,
        "high": None,
    }
    assert body["monthly"] == []
    assert body["companies"] == []
    assert body["top_skills"] == []
    assert body["insights_available"] is False
    assert body["upcoming_interviews"] == []
    assert len(body["by_status"]) == 7


def test_status_counts_come_in_pipeline_order_and_wishlist_is_not_submitted(client):
    headers = make_headers(client)
    create(client, headers, status="Applied")
    create(client, headers, status="Interview")
    create(client, headers, status="Wishlist", applied=None)

    body = fetch(client, headers)

    assert [item["status"] for item in body["by_status"]] == [
        "Wishlist",
        "Applied",
        "Assessment",
        "Shortlisted",
        "Interview",
        "Offer Received",
        "Rejected",
    ]
    counts = {item["status"]: item["count"] for item in body["by_status"]}
    assert counts["Wishlist"] == 1
    assert counts["Applied"] == 1
    assert counts["Interview"] == 1
    assert body["total"] == 3
    assert body["submitted"] == 2


def test_rates_use_status_history_not_just_the_current_status(client):
    headers = make_headers(client)
    first = create(client, headers)
    move(client, headers, first, "Shortlisted")
    move(client, headers, first, "Rejected")
    second = create(client, headers)
    move(client, headers, second, "Interview")
    move(client, headers, second, "Rejected")

    body = fetch(client, headers)

    assert (body["shortlist_rate"]["count"], body["shortlist_rate"]["total"]) == (1, 2)
    assert (body["interview_rate"]["count"], body["interview_rate"]["total"]) == (1, 2)
    assert (body["rejection_rate"]["count"], body["rejection_rate"]["total"]) == (2, 2)
    counts = {item["status"]: item["count"] for item in body["by_status"]}
    assert counts["Rejected"] == 2


def test_monthly_trend_fills_empty_months_and_counts_undated_applications(client):
    headers = make_headers(client)
    create(client, headers, applied="2026-09-15")
    create(client, headers, applied="2026-11-02")
    create(client, headers, status="Wishlist", applied=None)

    body = fetch(client, headers)

    assert body["monthly"] == [
        {"month": "2026-09", "count": 1},
        {"month": "2026-10", "count": 0},
        {"month": "2026-11", "count": 1},
    ]
    assert body["without_date"] == 1


def test_companies_are_summarised(client):
    headers = make_headers(client)
    create(client, headers, company="Acme", status="Applied")
    create(client, headers, company="Acme", status="Interview")
    create(client, headers, company="Beta", status="Applied")

    companies = fetch(client, headers)["companies"]

    assert companies[0] == {
        "company": "Acme",
        "applications": 2,
        "interviews": 1,
        "rejections": 0,
    }
    assert companies[1]["company"] == "Beta"


def test_top_skills_come_from_analysed_jobs(client):
    headers = make_headers(client)
    analyze(client, headers, create(client, headers, description="Requirements\nPython\nDocker\n"))
    analyze(client, headers, create(client, headers, description="Requirements\nPython\n"))

    body = fetch(client, headers)

    assert body["top_skills"] == [
        {"skill": "Python", "applications": 2},
        {"skill": "Docker", "applications": 1},
    ]


def test_each_user_only_sees_their_own_numbers(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    create(client, owner)
    create(client, other)
    create(client, other)

    assert fetch(client, owner)["total"] == 1
    assert fetch(client, other)["total"] == 2


def test_insights_stay_hidden_below_the_minimum(client):
    headers = make_headers(client)
    seed_internships(client, headers, 14, interviews=4)

    body = fetch(client, headers)

    assert body["submitted"] == 14
    assert body["insights_available"] is False
    assert body["skill_outcomes"] == []
    assert body["job_type_outcomes"] == []
    assert body["top_skills"] == [{"skill": "Python", "applications": 14}]


def test_insights_appear_at_the_minimum_with_job_types_merged(client):
    headers = make_headers(client)
    seed_internships(client, headers, 15, interviews=4)

    body = fetch(client, headers)

    assert body["insights_available"] is True
    assert body["min_applications"] == 15
    skill = body["skill_outcomes"][0]
    assert skill["skill"] == "Python"
    assert skill["applications"] == 15
    assert (skill["interview"]["count"], skill["interview"]["total"]) == (4, 15)
    group = body["job_type_outcomes"][0]
    assert len(body["job_type_outcomes"]) == 1
    assert group["name"] == "Internship"
    assert group["applications"] == 15
    assert (group["interview"]["count"], group["interview"]["total"]) == (4, 15)


def test_only_future_interviews_are_listed_as_upcoming(client):
    headers = make_headers(client)
    application = create(client, headers)
    for when, name in (("2020-01-01T10:00:00Z", "Old"), ("2099-01-01T10:00:00Z", "New")):
        client.post(
            f"/api/applications/{application['id']}/interviews",
            json={"scheduled_at": when, "round_name": name},
            headers=headers,
        )

    upcoming = fetch(client, headers)["upcoming_interviews"]

    assert [item["round_name"] for item in upcoming] == ["New"]
    assert upcoming[0]["job_title"] == "Developer"


def test_rates_carry_a_plausible_range_and_the_notice_avoids_causal_claims(client):
    headers = make_headers(client)
    for status in ("Interview", "Interview", "Applied", "Applied", "Applied"):
        create(client, headers, status=status)

    body = fetch(client, headers)
    rate = body["interview_rate"]

    assert (rate["count"], rate["total"]) == (2, 5)
    assert rate["rate"] == pytest.approx(0.4)
    assert 0.10 < rate["low"] < 0.13
    assert 0.75 < rate["high"] < 0.79
    assert "does not mean it caused" in body["notice"]
    assert "ever reached Interview" in body["definitions"]["interview"]