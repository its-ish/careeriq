import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { apiGet } from '../api/client'
import { useAuth } from '../auth/useAuth'

const FEATURES = [
  [
    'Track every application',
    'Keep companies, roles, notes and status in one place, with search and a history of every stage.',
  ],
  [
    'Understand your resume',
    'Upload a text-based PDF and see the technical skills, education and experience CareerIQ finds.',
  ],
  [
    'Compare with a job',
    'See how closely a resume matches a job description, and which required skills are covered or missing.',
  ],
  [
    'Know what to learn next',
    'Get a prioritised plan for each gap, with free learning resources and progress tracking.',
  ],
  [
    'Practise for interviews',
    'Work through technical, resume and HR questions, and save the ones you want to revisit.',
  ],
  [
    'See your progress honestly',
    'View rates with plausible ranges, and skill insights only once there is enough data to mean something.',
  ],
]

const STEPS = [
  'Create an account.',
  'Add the jobs you are applying to and upload your resume.',
  'Compare them, find the gaps and follow the learning plan.',
  'Practise interview questions and watch your progress.',
]

const LIMITS = [
  'A match score compares the meaning of two texts. It is not a prediction of whether you will be hired.',
  'Skills are found by matching a fixed list, so a skill outside that list is not detected.',
  'Interview questions come from a hand-written bank and templates, not from AI, and come without model answers.',
  'Scanned or image-only PDFs are not supported yet.',
]

const BADGE_STYLES = {
  checking: 'bg-warning-bg text-warning',
  online: 'bg-success-bg text-success',
  offline: 'bg-danger-bg text-danger',
}

export default function HomePage() {
  const { user, loading } = useAuth()
  const [apiStatus, setApiStatus] = useState('checking')

  useEffect(() => {
    let cancelled = false
    apiGet('/api/health')
      .then(() => {
        if (!cancelled) setApiStatus('online')
      })
      .catch(() => {
        if (!cancelled) setApiStatus('offline')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="min-h-screen bg-cream">
      <main>
        <section className="mx-auto max-w-5xl px-6 pb-16 pt-24 text-center">
          <h1 className="font-display text-5xl font-bold text-blood sm:text-7xl">CareerIQ</h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
            Track your job applications, compare your resume with each role, find skill gaps and
            practise for interviews.
          </p>
          <div className="mt-10 flex min-h-12 flex-wrap justify-center gap-3">
            {!loading && user && (
              <Link to="/dashboard" className="btn btn-primary px-6 py-3 text-base">
                Go to dashboard
              </Link>
            )}
            {!loading && !user && (
              <>
                <Link to="/register" className="btn btn-primary px-6 py-3 text-base">
                  Get started
                </Link>
                <Link to="/login" className="btn btn-secondary px-6 py-3 text-base">
                  Log in
                </Link>
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="features-heading" className="mx-auto max-w-5xl px-6 py-12">
          <h2 id="features-heading" className="page-title">
            What you can do
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([title, text]) => (
              <article key={title} className="card p-6">
                <h3 className="text-lg font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-sm text-muted">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="steps-heading" className="bg-whisper/40 py-14">
          <div className="mx-auto max-w-5xl px-6">
            <h2 id="steps-heading" className="page-title">
              How it works
            </h2>
            <ol aria-label="How it works" className="mt-8 space-y-3">
              {STEPS.map((step, index) => (
                <li key={step} className="card flex items-start gap-4 p-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blood text-sm font-semibold text-paper">
                    {index + 1}
                  </span>
                  <span className="pt-1 text-ink">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="limits-heading" className="mx-auto max-w-5xl px-6 py-14">
          <h2 id="limits-heading" className="page-title">
            Good to know
          </h2>
          <ul className="card mt-6 list-disc space-y-2 p-6 pl-10 text-sm text-ink">
            {LIMITS.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="px-6 py-10 text-center">
        <p className={`badge ${BADGE_STYLES[apiStatus]}`}>{`Service status: ${apiStatus}`}</p>
      </footer>
    </div>
  )
}