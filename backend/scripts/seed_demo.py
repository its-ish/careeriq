import argparse
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlparse

import pymupdf
import requests

DEMO_NAME = "Demo User"
DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "DemoPass12345"

RESUME_TEXT = """Alex Demo
Backend developer (a fictional demo profile)

Education
B.Tech in Computer Science, Example Institute of Technology, 2024

Experience
Backend intern, Example Labs, 6 months in 2024
Built REST API services with Python, FastAPI and PostgreSQL.
Wrote automated tests with Pytest and used Git and Docker every day.
Built a small React and JavaScript dashboard for an internal tool.

Projects
Job tracker: Python, FastAPI, SQL, PostgreSQL and Docker.
"""

# company, title, job type, location, days ago, status path, required skills, preferred skills, years
APPLICATIONS = [
    ("Northwind Analytics", "Backend Developer", "Full-time", "Pune", 6,
     ["Applied", "Assessment", "Shortlisted", "Interview"],
     ["Python", "FastAPI", "PostgreSQL", "Docker"], ["AWS"], 1),
    ("Brightpath Software", "Python Developer", "Full-time", "Remote", 12,
     ["Applied", "Rejected"], ["Python", "SQL", "Git"], ["Docker", "Pytest"], None),
    ("Lumen Labs", "Junior Software Engineer", "Full-time", "Bengaluru", 20,
     ["Applied", "Assessment", "Rejected"], ["Python", "JavaScript", "SQL"], ["React", "Git"], None),
    ("Orchard Systems", "Full Stack Developer", "Full-time", "Hyderabad", 27,
     ["Applied", "Shortlisted", "Interview", "Offer Received"],
     ["JavaScript", "React", "REST API", "Git"], ["TypeScript", "Docker"], 2),
    ("Kestrel Data", "Data Engineer", "Full-time", "Remote", 33,
     ["Applied", "Rejected"], ["Python", "SQL", "PostgreSQL"], ["AWS", "Docker"], None),
    ("Bluefin Health", "Backend Intern", "Internship", "Chennai", 38,
     ["Applied", "Shortlisted", "Interview"], ["Python", "FastAPI", "Git"], ["PostgreSQL", "Pytest"], None),
    ("Tallow Street Games", "Web Developer Intern", "Internship", "Remote", 44,
     ["Applied", "Rejected"], ["JavaScript", "React", "Git"], ["TypeScript"], None),
    ("Quillon Cloud", "Cloud Platform Engineer", "Full-time", "Mumbai", 51,
     ["Applied", "Assessment"], ["Python", "AWS", "Kubernetes", "Linux"], ["Docker"], 3),
    ("Marlow and Finch", "QA Automation Intern", "Internship", "Pune", 57,
     ["Applied"], ["Python", "Pytest", "Git"], ["Docker"], None),
    ("Aster Robotics", "Software Intern", "Internship", "Remote", 63,
     ["Applied", "Shortlisted"], ["Python", "Git", "Linux"], ["Docker"], None),
    ("Harbor Logistics", "API Developer", "Full-time", "Delhi", 70,
     ["Applied", "Rejected"], ["Python", "FastAPI", "REST API", "SQL"], ["PostgreSQL", "Docker"], 2),
    ("Cobalt Retail Tech", "Backend Developer", "Full-time", "Remote", 78,
     ["Applied", "Assessment", "Shortlisted"], ["Python", "PostgreSQL", "Docker", "Git"], ["Kubernetes"], None),
    ("Juniper Apps", "Frontend Intern", "Internship", "Remote", 85,
     ["Applied", "Rejected"], ["JavaScript", "React", "Git"], ["TypeScript"], None),
    ("Redwood Fintech", "DevOps Intern", "Internship", "Bengaluru", 92,
     ["Applied", "Interview"], ["Linux", "Docker", "Git"], ["Kubernetes", "AWS"], None),
    ("Sable Systems", "Python Developer Intern", "Internship", "Remote", 98,
     ["Applied", "Rejected"], ["Python", "SQL", "Git"], ["Pytest"], None),
    ("Zephyr Commerce", "Junior Backend Developer", "Full-time", "Gurugram", 104,
     ["Applied", "Rejected"], ["Python", "FastAPI", "SQL"], ["Docker"], None),
    ("Willow Education", "Software Engineer", "Full-time", "Remote", None,
     ["Wishlist"], ["Python", "REST API", "PostgreSQL"], ["AWS"], None),
    ("Fable Mobility", "Platform Engineer", "Full-time", "Pune", None,
     ["Wishlist"], ["Python", "Kubernetes", "AWS", "Linux"], ["Azure"], None),
]

STRONG_FIT = "Northwind Analytics"
GAPPY = "Quillon Cloud"
UPCOMING = [
    ("Northwind Analytics", "Technical round", 4, "Bring a laptop. Fictional demo interview."),
    ("Bluefin Health", "HR round", 9, "Fictional demo interview."),
    ("Redwood Fintech", "Panel round", 13, "Fictional demo interview."),
]


class Api:
    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip("/")
        self.session = requests.Session()
        self.token = None

    def call(self, method, path, **kwargs):
        headers = kwargs.pop("headers", {})
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        response = self.session.request(
            method, self.base_url + path, headers=headers, timeout=180, **kwargs
        )
        if response.status_code not in (200, 201, 204):
            raise SystemExit(
                f"{method} {path} failed with status {response.status_code}: {response.text[:300]}"
            )
        return response.json() if response.content else None


def description(title, required, preferred, years):
    lines = [f"We are hiring a {title}. This is a fictional demo listing."]
    if years:
        lines.append(f"We need {years} years of experience.")
    lines += ["", "Requirements", *required, "", "Nice to have", *preferred]
    return "\n".join(lines)


def resume_pdf() -> bytes:
    document = pymupdf.open()
    page = document.new_page()
    leftover = page.insert_textbox(pymupdf.Rect(50, 50, 550, 780), RESUME_TEXT, fontsize=11)
    if leftover < 0:
        raise SystemExit("The demo resume text did not fit on the page.")
    data = document.tobytes()
    document.close()
    return data


def sign_in(api: Api) -> None:
    response = api.session.post(
        api.base_url + "/api/auth/register",
        json={"full_name": DEMO_NAME, "email": DEMO_EMAIL, "password": DEMO_PASSWORD},
        timeout=60,
    )
    if response.status_code not in (201, 409):
        raise SystemExit(f"Registering failed with status {response.status_code}: {response.text[:300]}")
    token = api.call("POST", "/api/auth/login", data={"username": DEMO_EMAIL, "password": DEMO_PASSWORD})
    api.token = token["access_token"]


def main() -> None:
    parser = argparse.ArgumentParser(description="Create made-up demo data in a local CareerIQ.")
    parser.add_argument("--base-url", default="http://127.0.0.1:8080")
    args = parser.parse_args()
    if urlparse(args.base_url).hostname not in ("127.0.0.1", "localhost"):
        raise SystemExit("Refusing to run: this script only seeds a CareerIQ on this computer.")

    api = Api(args.base_url)
    print("Signing in as the demo account...")
    sign_in(api)
    existing = api.call("GET", "/api/applications?limit=1&offset=0")
    if existing["total"] > 0:
        raise SystemExit(
            "The demo account already has applications, so nothing was changed. "
            "To start again, run: docker compose down -v (this deletes ALL data in the Compose database)."
        )

    print("Creating applications and analysing their job descriptions...")
    applications = {}
    today = date.today()
    for company, title, job_type, location, days_ago, path, required, preferred, years in APPLICATIONS:
        body = {
            "company_name": company,
            "job_title": title,
            "job_type": job_type,
            "location": location,
            "status": path[0],
            "job_description": description(title, required, preferred, years),
        }
        if days_ago is not None:
            body["applied_date"] = (today - timedelta(days=days_ago)).isoformat()
        created = api.call("POST", "/api/applications", json=body)
        for status in path[1:]:
            api.call("PATCH", f"/api/applications/{created['id']}", json={"status": status})
        api.call("POST", "/api/jobs/analyze", json={"job_id": created["job_id"]})
        applications[company] = created

    print("Uploading the fictional resume...")
    resume = api.call(
        "POST",
        "/api/resumes",
        files={"file": ("alex-demo-resume.pdf", resume_pdf(), "application/pdf")},
    )

    print("Comparing the resume with two jobs (the first comparison loads the model)...")
    matches = {}
    for company in (STRONG_FIT, GAPPY):
        matches[company] = api.call(
            "POST",
            "/api/matches",
            json={"resume_id": resume["id"], "job_id": applications[company]["job_id"]},
        )

    print("Setting roadmap progress...")
    roadmap = api.call("GET", f"/api/matches/{matches[GAPPY]['id']}/roadmap")
    for item, progress in zip(roadmap["items"], ("in_progress", "done")):
        api.call(
            "PATCH",
            f"/api/matches/{matches[GAPPY]['id']}/roadmap/progress",
            json={"skill": item["skill"], "progress": progress},
        )

    print("Saving interview questions...")
    job_id = applications[STRONG_FIT]["job_id"]
    questions = api.call("GET", f"/api/jobs/{job_id}/questions?resume_id={resume['id']}")["questions"]
    picks = []
    for category in ("technical", "technical", "resume", "hr"):
        pick = next(q for q in questions if q["category"] == category and q not in picks)
        picks.append(pick)
    for pick, progress in zip(picks, ("practising", "confident", "to_practise", "confident")):
        saved = api.call(
            "POST",
            f"/api/jobs/{job_id}/questions/saved",
            json={"text": pick["text"], "resume_id": resume["id"]},
        )
        api.call("PATCH", f"/api/questions/saved/{saved['id']}", json={"progress": progress})

    print("Scheduling upcoming interviews...")
    now = datetime.now(timezone.utc)
    for company, round_name, days_ahead, notes in UPCOMING:
        when = (now + timedelta(days=days_ahead)).replace(hour=5, minute=0, second=0, microsecond=0)
        api.call(
            "POST",
            f"/api/applications/{applications[company]['id']}/interviews",
            json={"scheduled_at": when.isoformat(), "round_name": round_name, "notes": notes},
        )

    print()
    print(f"Done: {len(applications)} applications, 1 resume, 2 matches, 4 saved questions, 3 interviews.")
    print(f"Open {args.base_url} and sign in as {DEMO_EMAIL} / {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()