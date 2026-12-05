import pymupdf

RESUME_TEXT = (
    "Jane Doe\nPython developer who built FastAPI services with PostgreSQL "
    "and Docker for several years."
)
JOB_TEXT = "Requirements\nPython\nFastAPI\nAWS\nNice to have\nDocker\nKubernetes\n"


def make_headers(client, email="owner@example.com"):
    client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": email, "password": "StrongPass123"},
    )
    response = client.post(
        "/api/auth/login", data={"username": email, "password": "StrongPass123"}
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def make_pdf(text=RESUME_TEXT):
    document = pymupdf.open()
    page = document.new_page()
    page.insert_textbox(pymupdf.Rect(50, 50, 550, 750), text)
    data = document.tobytes()
    document.close()
    return data


def upload_resume(client, headers):
    response = client.post(
        "/api/resumes",
        files={"file": ("resume.pdf", make_pdf(), "application/pdf")},
        headers=headers,
    )
    return response.json()["id"]


def create_job(client, headers, description=JOB_TEXT):
    body = {"company_name": "Acme", "job_title": "Developer"}
    if description is not None:
        body["job_description"] = description
    return client.post("/api/applications", json=body, headers=headers).json()


def make_match(client, headers):
    resume_id = upload_resume(client, headers)
    job = create_job(client, headers)
    response = client.post(
        "/api/matches",
        json={"resume_id": resume_id, "job_id": job["job_id"]},
        headers=headers,
    )
    return response.json()["id"]


def read_gap(client, headers, match_id):
    return client.get(f"/api/matches/{match_id}/gap", headers=headers)


def test_gap_requires_login(client):
    assert client.get("/api/matches/1/gap").status_code == 401


def test_gap_separates_matched_partial_and_missing(client):
    headers = make_headers(client)
    match_id = make_match(client, headers)

    body = read_gap(client, headers, match_id).json()

    assert [item["name"] for item in body["matched"]] == ["Docker", "FastAPI", "Python"]
    assert [item["name"] for item in body["partial"]] == ["Kubernetes"]
    assert body["partial"][0]["related_skills_you_have"] == ["Docker"]
    assert [item["name"] for item in body["missing"]] == ["AWS"]
    assert body["missing"][0]["priority"] == "high"


def test_plan_puts_the_required_gap_first(client):
    headers = make_headers(client)
    match_id = make_match(client, headers)

    plan = read_gap(client, headers, match_id).json()["plan"]

    assert [step["skill"] for step in plan] == ["AWS", "Kubernetes"]
    assert [step["order"] for step in plan] == [1, 2]
    assert plan[1]["priority"] == "low"


def test_demand_counts_only_other_jobs_of_the_same_user(client):
    headers = make_headers(client)
    other_user = make_headers(client, "other@example.com")
    match_id = make_match(client, headers)

    for owner in (headers, other_user):
        job = create_job(client, owner, "Requirements\nAWS\n")
        client.post("/api/jobs/analyze", json={"job_id": job["job_id"]}, headers=owner)

    body = read_gap(client, headers, match_id).json()

    assert body["missing"][0]["other_jobs_requesting"] == 1
    assert "1 other job(s)" in body["plan"][0]["advice"]


def test_gap_for_a_job_without_other_jobs_has_zero_demand(client):
    headers = make_headers(client)
    match_id = make_match(client, headers)

    body = read_gap(client, headers, match_id).json()

    assert body["missing"][0]["other_jobs_requesting"] == 0


def test_cannot_read_another_users_gap(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    match_id = make_match(client, owner)

    assert read_gap(client, other, match_id).status_code == 404


def test_gap_carries_a_notice_about_its_limits(client):
    headers = make_headers(client)
    match_id = make_match(client, headers)

    body = read_gap(client, headers, match_id).json()

    assert "fixed skills list" in body["notice"]