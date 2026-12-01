# CareerIQ Requirements

## Problem
Job seekers struggle to track applications, understand skill gaps and decide what to learn next.

## Target users
Students, fresh graduates and job seekers.

## MVP user stories
| ID | As a user, I want to | So that | Done when |
|----|----------------------|---------|-----------|
| US01 | register and log in | my data is private | I cannot see another user's data |
| US02 | add, edit and delete applications | my records stay accurate | changes remain after a refresh |
| US03 | search and filter applications | I find them quickly | results match company, title or status |
| US04 | upload a text-based PDF resume | my skills are extracted | I can view the extracted skills |
| US05 | analyse a job description | I know its requirements | skills are listed by category |
| US06 | compare a resume with a job | I see my fit | I see similarity, coverage and missing skills |
| US07 | get a learning roadmap | I know what to learn | missing skills have free resources |
| US08 | practise interview questions | I can prepare | I can save questions and track progress |
| US09 | view analytics | I understand my progress | charts match my records |

## Application statuses
Wishlist, Applied, Assessment, Shortlisted, Interview, Offer Received, Rejected.
Every status change is recorded with its date.

## Non-functional requirements
- Passwords are stored only as hashes.
- Secrets are never committed to Git.
- Only PDF uploads within a size limit are accepted.
- Pages work on mobile and desktop.
- Core features use no paid services.

## Limitations
- Scanned resumes are not supported.
- Match scores are not hiring probabilities.
- Analytics show associations, not causes.

## Out of scope for the MVP
OCR, password reset, email reminders, browser extension, paid AI APIs.

## My notes
- The problem in my own words:
- The feature I would use most: