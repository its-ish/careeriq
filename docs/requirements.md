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
| US05 | analyse a job description | I know its requirements | skills are listed by category, required or preferred |
| US06 | compare a resume with a job | I see my fit | I see similarity, coverage and missing skills |
| US07 | get a learning roadmap | I know what to learn | missing skills appear in a prioritised plan, with free resources where the curated list has them |
| US08 | practise interview questions | I can prepare | I can save questions and track progress |
| US09 | view analytics | I understand my progress | charts match my records, and small samples are flagged |
| US10 | manage my account | I control my data | I can change my name and password, and delete my account with all its data |
| US11 | record interviews | I can see what is coming up | upcoming interviews appear on my dashboard |

## Application statuses
Wishlist, Applied, Assessment, Shortlisted, Interview, Offer Received, Rejected.
Every status change is recorded with its date.

## Non-functional requirements
- Passwords are stored only as hashes.
- Secrets are never committed to Git.
- Only PDF uploads within a size limit are accepted.
- Repeated failed logins and expensive requests are rate limited.
- Pages work on mobile and desktop and can be used with a keyboard.
- Core features use no paid services, and nothing needs a payment card.
- The project runs locally with one command (Docker Compose) or by a manual setup.

## Limitations
- Scanned resumes are not supported.
- Match scores are not hiring probabilities, and similarity is not a percentage.
- Skills are found by matching a fixed list, so a skill outside the list is not detected.
- Required versus preferred is a keyword guess.
- Interview questions come from a hand-written bank and templates, not from AI, and have no model answers.
- Analytics show associations, not causes. Outcomes by skill are hidden until there are 15 submitted applications.
- The application is not hosted online. The backend needs at least about 768 MB of memory, and no free host without a payment card was found.
- The rate limiter is in memory. The login token is kept in `localStorage`, and a password change does not end other sessions.

## Out of scope for the MVP
OCR, password reset, email reminders, browser extension, paid AI APIs, hosted deployment, ending sessions on other devices, styled confirmation dialogs.

## My notes
- The problem in my own words:
- The feature I would use most:
