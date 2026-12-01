# CareerIQ Database Design

```mermaid
erDiagram
    users ||--o{ resumes : uploads
    users ||--o{ companies : records
    users ||--o{ jobs : saves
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
    skills ||--o{ learning_resources : has
    users ||--o{ skill_recommendations : receives
    jobs ||--o{ skill_recommendations : prompts
    skills ||--o{ skill_recommendations : targets
    users |o--o{ interview_questions : owns
    jobs |o--o{ interview_questions : prompts
    resumes |o--o{ interview_questions : prompts
    skills |o--o{ interview_questions : covers
    users ||--o{ saved_questions : saves
    interview_questions ||--o{ saved_questions : "saved as"

    users {
        int id PK
        string full_name
        string email UK
        string password_hash
        datetime created_at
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
    companies {
        int id PK
        int user_id FK
        string name
    }
    jobs {
        int id PK
        int user_id FK
        int company_id FK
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
        string status
        date applied_date
        text notes
    }
    application_status_history {
        int id PK
        int application_id FK
        string status
        datetime changed_at
    }
    interviews {
        int id PK
        int application_id FK
        datetime scheduled_at
        string round_name
        text notes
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
    learning_resources {
        int id PK
        int skill_id FK
        string title
        string url
        string level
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
        int resume_id FK
        int skill_id FK
        text question_text
        string category
        string difficulty
    }
    saved_questions {
        int user_id PK, FK
        int question_id PK, FK
        string progress
    }
```

## Design rules
- A company, job or resume is visible only to its owner.
- A job can exist without an application or a known company.
- A question with no user belongs to the shared question bank.
- Linked records must belong to the same user.