import pymupdf
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import SkillRecommendation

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
    body = {"company_name": "Acme", "job_title": "Developer", "job_description": description}
    return client.post("/api/applications", json=body, headers=headers).json()


def make_match(client, headers, description=JOB_TEXT):
    resume_id = upload_resume(client, headers)
    job = create_job(client, headers, description)
    response = client.post(
        "/api/matches",
        json={"resume_id": resume_id, "job_id": job["job_id"]},
        headers=headers,
    )
    return response.json()["id"], job


def get_roadmap(client, headers, match_id):
    return client.get(f"/api/matches/{match_id}/roadmap", headers=headers)


def set_progress(client, headers, match_id, skill, progress):
    return client.patch(
        f"/api/matches/{match_id}/roadmap/progress",
        json={"skill": skill, "progress": progress},
        headers=headers,
    )


def test_roadmap_requires_login(client):
    assert client.get("/api/matches/1/roadmap").status_code == 401
    response = client.patch(
        "/api/matches/1/roadmap/progress", json={"skill": "AWS", "progress": "done"}
    )
    assert response.status_code == 401


def test_roadmap_lists_the_plan_with_paths_and_links(client):
    headers = make_headers(client)
    match_id, _job = make_match(client, headers)

    body = get_roadmap(client, headers, match_id).json()

    assert [item["skill"] for item in body["items"]] == ["AWS", "Kubernetes"]
    assert [item["progress"] for item in body["items"]] == ["not_started", "not_started"]
    assert body["completed"] == 0
    assert body["total"] == 2
    first = body["items"][0]
    assert first["has_curated_resources"] is True
    assert len(first["path"]) >= 3
    assert first["resources"][0]["url"].startswith("https://")
    assert "not a guarantee" in body["notice"]


def test_progress_is_saved_and_returned(client):
    headers = make_headers(client)
    match_id, _job = make_match(client, headers)

    response = set_progress(client, headers, match_id, "AWS", "in_progress")

    assert response.status_code == 200
    assert response.json()["items"][0]["progress"] == "in_progress"
    saved = get_roadmap(client, headers, match_id).json()
    assert saved["items"][0]["progress"] == "in_progress"
    assert saved["items"][1]["progress"] == "not_started"


def test_completed_counts_finished_skills(client):
    headers = make_headers(client)
    match_id, _job = make_match(client, headers)

    body = set_progress(client, headers, match_id, "AWS", "done").json()

    assert body["completed"] == 1
    assert body["total"] == 2


def test_invalid_progress_value_is_rejected(client):
    headers = make_headers(client)
    match_id, _job = make_match(client, headers)

    assert set_progress(client, headers, match_id, "AWS", "finished").status_code == 422


def test_skill_outside_the_plan_is_rejected(client):
    headers = make_headers(client)
    match_id, _job = make_match(client, headers)

    assert set_progress(client, headers, match_id, "Python", "done").status_code == 404
    assert set_progress(client, headers, match_id, "Cobol", "done").status_code == 404


def test_cannot_use_another_users_match(client):
    owner = make_headers(client, "owner@example.com")
    other = make_headers(client, "other@example.com")
    match_id, _job = make_match(client, owner)

    assert get_roadmap(client, other, match_id).status_code == 404
    assert set_progress(client, other, match_id, "AWS", "done").status_code == 404


def test_repeated_updates_keep_one_row(client, test_engine):
    headers = make_headers(client)
    match_id, _job = make_match(client, headers)

    set_progress(client, headers, match_id, "AWS", "in_progress")
    set_progress(client, headers, match_id, "AWS", "done")

    with Session(test_engine) as db:
        assert db.scalar(select(func.count(SkillRecommendation.id))) == 1
    assert get_roadmap(client, headers, match_id).json()["items"][0]["progress"] == "done"


def test_skill_without_curated_resources_is_flagged(client):
    headers = make_headers(client)
    match_id, _job = make_match(client, headers, "Requirements\nTerraform\n")

    item = get_roadmap(client, headers, match_id).json()["items"][0]

    assert item["skill"] == "Terraform"
    assert item["has_curated_resources"] is False
    assert item["path"] == []
    assert item["resources"] == []


def test_deleting_the_application_deletes_its_progress(client, test_engine):
    headers = make_headers(client)
    match_id, job = make_match(client, headers)
    set_progress(client, headers, match_id, "AWS", "done")

    client.delete(f"/api/applications/{job['id']}", headers=headers)

    with Session(test_engine) as db:
        assert db.scalar(select(func.count(SkillRecommendation.id))) == 0