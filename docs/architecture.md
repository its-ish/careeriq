# CareerIQ Architecture

## Overview

```mermaid
flowchart LR
    Browser["Browser: React single-page app"] -->|HTTP| Nginx["nginx: static files and /api proxy"]
    Nginx -->|"/api/*"| API["FastAPI backend"]
    API -->|SQLAlchemy| DB[("PostgreSQL")]
    API --- NLP["In-process NLP: spaCy skill matcher and Sentence Transformers model"]
```

The NLP code runs inside the backend process. Nothing calls an external or paid service.

## Technology

| Part | Technology |
|------|------------|
| Frontend | React 19, Vite, React Router, Tailwind CSS v4 (design tokens in `index.css`), Recharts, Vitest |
| Backend | FastAPI, Pydantic, SQLAlchemy, Alembic, pytest |
| Database | PostgreSQL, with schema changes managed by Alembic migrations |
| Skills and text | spaCy `PhraseMatcher` (blank pipeline, no model download), PyMuPDF for PDF text |
| Similarity | Sentence Transformers `all-MiniLM-L6-v2` (CPU), cosine similarity |
| Security | Argon2 password hashes, JWT bearer tokens, in-memory rate limiting, security headers |

## Running it

| Mode | How |
|------|-----|
| Docker Compose | `docker compose up --build`: three services (`db`, `backend`, `frontend`). Only nginx is published, on `127.0.0.1:8080`. The backend and database are reachable only inside the Compose network. The backend runs migrations before it starts and is limited to 1 GB of memory |
| Development | Vite dev server on port 5173, uvicorn on port 8000 (CORS allows the Vite origin), PostgreSQL running locally |

In Compose, the built frontend uses an empty API base address, so the browser calls `/api/...` on the same address as the page and nginx forwards those calls to the backend. nginx replaces `X-Forwarded-For` with the connecting address, and uvicorn uses it as the client address, so rate limits apply to the real client.

## Backend layers

| Layer | Responsibility |
|-------|----------------|
| routers | Receive requests and return responses |
| schemas | Validate incoming and outgoing data |
| services | Business logic and NLP |
| models | Describe database tables |
| db | Manage database connections |
| core | Settings, security, rate limiting, security headers |
| data | Curated lists: skills, related skills, learning resources, interview questions |

## Frontend

- Pages: Home, Login, Register, Dashboard, Applications, Add and Edit application, Resumes, Analyze job, Match, Skill gap, Roadmap, Interview, Profile.
- `apiRequest` wraps `fetch`, adds the JWT, and turns server errors into readable messages. The token is kept in `localStorage`.
- The sidebar layout, an error boundary and a loading fallback wrap every signed-in page. The Dashboard (and Recharts) is loaded on demand.
- Colours, fonts and shared classes (buttons, cards, fields, alerts, badges) are defined once in `index.css`.

## API overview

| Area | Endpoints |
|------|-----------|
| Health | `GET /api/health` |
| Account | `POST /api/auth/register`, `POST /api/auth/login`, `GET` and `PATCH /api/auth/me`, `POST /api/auth/change-password`, `POST /api/auth/delete-account` |
| Applications | `/api/applications` (create, list with search, status filter and pagination, read, update, delete) |
| Interviews | `POST /api/applications/{id}/interviews`, `GET /api/interviews` (optional `upcoming`), `DELETE /api/interviews/{id}` |
| Resumes | `POST`, `GET` (list and by id) and `DELETE` on `/api/resumes` |
| Jobs | `POST /api/jobs/analyze`, `GET /api/jobs/{id}/skills` |
| Matching | `POST /api/matches`, `GET /api/matches/{id}`, `GET /api/matches/{id}/gap`, `GET /api/matches/{id}/roadmap`, `PATCH /api/matches/{id}/roadmap/progress` |
| Interview practice | `GET /api/jobs/{id}/questions`, `POST /api/jobs/{id}/questions/saved`, `GET /api/questions/saved`, `PATCH` and `DELETE /api/questions/saved/{id}` |
| Analytics | `GET /api/analytics` |

## Flow: add a job application
1. The user submits a form in React.
2. React sends `POST /api/applications` with JSON and a JWT.
3. The backend verifies the JWT.
4. A schema validates the data.
5. A service applies the rules, reusing a company with the same name, and records the first status in the history.
6. SQLAlchemy saves the rows in PostgreSQL.
7. The API returns status 201 and the new application.
8. React updates the list.

## Flow: upload a resume
1. React sends the PDF to `POST /api/resumes`.
2. The backend checks the user, the upload rate limit, the `.pdf` extension, the 5 MB size limit and the `%PDF-` file signature.
3. PyMuPDF opens the file in memory. Password-protected files and files over 20 pages are rejected, and reading stops once 100,000 characters of text are collected.
4. A service cleans the text, finds skills with the spaCy matcher against a fixed list, and looks for education and experience sections by their headings.
5. The text and skills are saved. The PDF itself is not kept.
6. The API returns the extracted information. A PDF with no readable text (a scan) gets a clear message.

## Flow: analyse a job description
1. React sends the job ID and optionally new text to `POST /api/jobs/analyze`.
2. The same matcher finds skills. Skills under a "nice to have" style heading or phrase are marked preferred, and the rest required. This is a keyword guess, and the interface says so.
3. The result replaces the job's saved skills.

## Flow: match a resume to a job
1. React sends a resume ID and job ID to `POST /api/matches`.
2. The backend checks the rate limit and that the user owns both records.
3. The resume and job texts are split into chunks and embedded with the Sentence Transformers model. Cosine similarity is calculated. It is **not a percentage and not a hiring probability**.
4. Skill coverage is calculated separately: required skills found on the resume divided by required skills in the job. Preferred skills are reported separately.
5. The report, including the best matching resume passages, is saved as a snapshot and returned.

## Flow: skill gap and roadmap
1. The gap is recomputed from the saved match: skills matched, partially matched (a related skill is on the resume) and missing, with priorities and demand from the user's other jobs.
2. The roadmap adds a learning path and free resources for skills in the curated list, and says so honestly when a skill has none.
3. Progress per skill and job is saved in `skill_recommendations`.

## Flow: interview practice
1. Questions are generated on request from the job's skills (and optionally a resume's skills) using a hand-written bank and templates. They are not generated by AI and come without model answers.
2. Saving a question sends its exact text. The server regenerates the set and stores the question only if the text belongs to it.

## Flow: analytics
1. Applications are loaded with their status history, so "ever reached" a stage is counted, not only the current status.
2. Rates come with counts and a 95% plausible range (Wilson interval).
3. Outcomes by skill and job type stay hidden until 15 submitted applications exist, and appear only for groups of at least 4. The page says these are associations, not causes.

## Security

| Measure | Detail |
|---------|--------|
| Passwords | Argon2 hashes. The wrong-password path costs the same time as the right one |
| Authentication | JWT bearer token. Every route except register, login and health requires it, and a test enforces this |
| Ownership | Another user's record returns 404, and a test sends 18 cross-user requests to prove it |
| Rate limits | Login: 5 failures per 15 minutes per address and email, 20 per address. Password checks on profile endpoints: 5 failures per 15 minutes per user. Register: 10 per hour per address. Resume uploads: 20 per hour per user. Matching: 60 per hour per user |
| Headers | `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, plus `Cache-Control: no-store` and a strict content policy on API responses. nginx adds a content policy for the pages |
| Account deletion | Needs the password, and the database cascades through all of the user's data |
| Secrets | Read from environment variables or an untracked `.env`. Never committed |

## Errors
| Situation | Status |
|-----------|--------|
| Wrong password on a profile action, or an unreadable PDF | 400 |
| Missing or invalid login | 401 |
| Record not found or owned by someone else | 404 |
| Email already registered | 409 |
| File larger than 5 MB | 413 |
| Invalid input, or a PDF with no readable text | 422 |
| Rate limit reached | 429 (with a `Retry-After` header) |
| Unexpected server failure | 500 |

## Known limits of this design
- The rate limiter keeps its counters in memory, so a restart clears them and several server processes would each count separately.
- The JWT is stored in `localStorage`, and changing a password does not end sessions on other devices. Tokens expire after 60 minutes.
- Nothing stops two heavy matches running at once. The backend needs about 768 MB at minimum, and the Compose file limits it to 1 GB.
- The backend is not hosted online: no free hosting option found fits its memory needs without a payment card.
