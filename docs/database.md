# CareerIQ Database Design

13 application tables in PostgreSQL, created by nine Alembic migrations (latest revision `44429ee88bd8`). This page was written from the live schema, using `information_schema.columns` and `pg_constraint`.

```mermaid
erDiagram
    users ||--o{ companies : records
    users ||--o{ jobs : saves
    users ||--o{ resumes : uploads
    users ||--o{ skill_recommendations : tracks
    users ||--o{ interview_questions : saves
    companies |o--o{ jobs : offers
    jobs ||--o| applications : "tracked as"
    applications ||--o{ application_status_history : has
    applications ||--o{ interviews : schedules
    resumes ||--o{ resume_skills : contains
    skills ||--o{ resume_skills : "appears in"
    jobs ||--o{ job_skills : requires
    skills ||--o{ job_skills : "requested in"
    resumes ||--o{ match_reports : "compared in"
    jobs ||--o{ match_reports : "compared in"
    jobs ||--o{ skill_recommendations : prompts
    skills ||--o{ skill_recommendations : targets
    jobs ||--o{ interview_questions : prompts
    skills |o--o{ interview_questions : covers

    users {
        int id PK
        string full_name
        string email UK
        string password_hash
        datetime created_at
    }
    companies {
        int id PK
        int user_id FK
        string name "unique per user"
    }
    jobs {
        int id PK
        int user_id FK
        int company_id FK "optional"
        string title
        text description
        string location
        string job_type
        string posting_url
        string experience_required
        datetime created_at
    }
    applications {
        int id PK
        int job_id FK, UK
        string status "enum of 7 statuses"
        date applied_date
        text notes
    }
    application_status_history {
        int id PK
        int application_id FK
        string status "enum"
        datetime changed_at
    }
    interviews {
        int id PK
        int application_id FK
        datetime scheduled_at
        string round_name
        text notes
    }
    resumes {
        int id PK
        int user_id FK
        string file_name
        text extracted_text
        text education
        text experience
        datetime uploaded_at
    }
    skills {
        int id PK
        string name UK
        string category
    }
    resume_skills {
        int resume_id PK, FK
        int skill_id PK, FK
    }
    job_skills {
        int job_id PK, FK
        int skill_id PK, FK
        boolean is_required
    }
    match_reports {
        int id PK
        int resume_id FK
        int job_id FK
        float similarity_score
        float skill_coverage
        json details
        datetime created_at
    }
    skill_recommendations {
        int id PK
        int user_id FK
        int job_id FK
        int skill_id FK
        string priority
        string progress
    }
    interview_questions {
        int id PK
        int user_id FK
        int job_id FK
        int skill_id FK "optional"
        string question_text
        string category
        string difficulty
        string progress
        datetime created_at
    }
```

## Delete rules

Every foreign key below cascades unless noted, so deleting a record removes what depends on it.

| Child column | Parent | When the parent is deleted |
|--------------|--------|----------------------------|
| companies.user_id, jobs.user_id, resumes.user_id, skill_recommendations.user_id, interview_questions.user_id | users | the child row is deleted |
| jobs.company_id | companies | **set to NULL** (the job stays) |
| applications.job_id, job_skills.job_id, match_reports.job_id, skill_recommendations.job_id, interview_questions.job_id | jobs | the child row is deleted |
| application_status_history.application_id, interviews.application_id | applications | the child row is deleted |
| resume_skills.resume_id, match_reports.resume_id | resumes | the child row is deleted |
| resume_skills.skill_id, job_skills.skill_id, skill_recommendations.skill_id | skills | the child row is deleted |
| interview_questions.skill_id | skills | **set to NULL** (the question stays) |

Deleting a user therefore removes all of that user's companies, jobs, applications, status history, interviews, resumes, matches, roadmap progress and saved questions. A test proves that deleting an account removes only that user's data. The shared `skills` rows are never removed.

## Uniqueness rules

| Rule | Meaning |
|------|---------|
| `applications.job_id` is unique | One application per job |
| `companies (user_id, name)` is unique | A company name is stored once per user |
| `skills.name` is unique | One row per skill, shared by every user |
| `skill_recommendations (user_id, job_id, skill_id)` is unique | One progress row per skill and job |
| `interview_questions (user_id, job_id, question_text)` is unique | Saving the same question twice keeps one row |
| `users.email` is unique | Enforced by a unique index |

## Indexes

Besides the primary keys and unique constraints above, these indexes support the lookups the API does most:

| Table | Indexed column |
|-------|----------------|
| companies, jobs, resumes, skill_recommendations, interview_questions | `user_id` |
| interview_questions, match_reports, skill_recommendations | `job_id` |
| match_reports | `resume_id` |
| application_status_history, interviews | `application_id` |

`jobs.company_id` and the `skill_id` columns of `resume_skills`, `job_skills`, `skill_recommendations` and `interview_questions` have no index of their own. Each of these tables is small per user, so scans are cheap for a personal tracker. They would be the first thing to revisit if the data grew.

## Design rules
- Users own companies, jobs, resumes, roadmap progress and saved questions directly. Applications, interviews, status history and match reports are owned **through** their job, application or resume. Every query filters by the signed-in user, and another user's record returns 404.
- Linked records must belong to the same user. The API checks the owner of both records before creating a match. The schema doesn't enforce this on its own.
- A job can exist without an application or a known company.
- Statuses are a PostgreSQL enum. Progress, priority, category and difficulty are plain strings that the API validates. The database has no CHECK constraints.
- Timestamps are stored with a time zone.
- `match_reports` are snapshots. `details` holds the detailed report, while the skill gap and the roadmap are recomputed each time they are viewed.
- The curated lists (skills, related skills, learning resources, interview question bank) live in Python data files, not tables.
- Only questions the user chooses to save are stored. Practice questions are regenerated on demand.
- Only the extracted text of a resume is stored, never the PDF.

## Changes from the original design
- No `learning_resources` table: the curated links are a tested Python file.
- No `saved_questions` table: `interview_questions` holds only saved questions, with a `progress` column.
- `interview_questions` has no `resume_id`, and every question belongs to a user. There is no shared question bank.
- `skill_recommendations` stores per-skill progress, and the plan itself is recomputed.
