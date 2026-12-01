# CareerIQ Architecture

## Overview
```text
React (browser)
   |  HTTP + JSON
FastAPI backend
   |  SQLAlchemy
PostgreSQL
```
The AI/NLP code runs inside the backend.

## Backend layers
| Layer | Responsibility |
|-------|----------------|
| routers | Receive requests and return responses |
| schemas | Validate incoming and outgoing data |
| services | Business logic and NLP |
| models | Describe database tables |
| db | Manage database connections |
| core | Settings and security |

## Flow: add a job application
1. The user submits a form in React.
2. React sends POST /api/applications with JSON and a JWT.
3. The backend verifies the JWT.
4. A schema validates the data.
5. A service applies the rules.
6. SQLAlchemy saves a row in PostgreSQL.
7. The API returns status 201 and the new application.
8. React updates the list.

## Flow: upload a resume
1. React sends the PDF to POST /api/resumes.
2. The backend checks the user, file type and size.
3. PyMuPDF extracts the text.
4. A service cleans the text and finds skills.
5. The text and skills are saved. The PDF itself is not kept.
6. The API returns the extracted information.

## Flow: match a resume to a job
1. React sends a resume ID and job ID to POST /api/matches.
2. The backend checks that the user owns the records.
3. A service compares skills and calculates similarity.
4. The report is saved and returned.

## Errors
| Situation | Status |
|-----------|--------|
| Missing or invalid login | 401 |
| Record not found or owned by someone else | 404 |
| Invalid input | 422 |
| Unexpected server failure | 500 |