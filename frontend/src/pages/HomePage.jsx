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
  checking: 'bg-amber-100 text-amber-800',
  online: 'bg-green-100 text-green-800',
  offline: 'bg-red-100 text-red-800',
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
    <div className="min-h-screen bg-slate-50">
      <main>
        <section className="px-6 pb-12 pt-20 text-center">
          <h1 className="text-4xl font-bold text-indigo-700 sm:text-6xl">CareerIQ</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-slate-600">
            Track your job applications, compare your resume with each role, find skill gaps and
            practise for interviews.
          </p>
          <div className="mt-8 flex min-h-12 justify-center gap-3">
            {!loading && user && (
              <Link
                to="/dashboard"
                className="rounded-lg bg-indigo-600 px-5 py-3 font-medium text-white hover:bg-indigo-700"
              >
                Go to dashboard
              </Link>
            )}
            {!loading && !user && (
              <>
                <Link
                  to="/register"
                  className="rounded-lg bg-indigo-600 px-5 py-3 font-medium text-white hover:bg-indigo-700"
                >
                  Get started
                </Link>
                <Link
                  to="/login"
                  className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-medium text-slate-700 hover:bg-slate-100"
                >
                  Log in
                </Link>
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="features-heading" className="mx-auto max-w-4xl px-6 py-10">
          <h2 id="features-heading" className="text-2xl font-semibold text-slate-900">
            What you can do
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([title, text]) => (
              <article key={title} className="rounded-2xl bg-white p-5 shadow-sm">
                <h3 className="font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm text-slate-600">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="steps-heading" className="mx-auto max-w-4xl px-6 py-10">
          <h2 id="steps-heading" className="text-2xl font-semibold text-slate-900">
            How it works
          </h2>
          <ol aria-label="How it works" className="mt-6 space-y-3">
            {STEPS.map((step, index) => (
              <li key={step} className="flex items-start gap-3 rounded-xl bg-white p-4 shadow-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                  {index + 1}
                </span>
                <span className="text-slate-700">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="limits-heading" className="mx-auto max-w-4xl px-6 py-10">
          <h2 id="limits-heading" className="text-2xl font-semibold text-slate-900">
            Good to know
          </h2>
          <ul className="mt-4 list-disc space-y-2 rounded-2xl bg-white p-5 pl-9 text-sm text-slate-700 shadow-sm">
            {LIMITS.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="px-6 py-8 text-center">
        <p
          className={`inline-block rounded-full px-4 py-1 text-xs font-medium ${BADGE_STYLES[apiStatus]}`}
        >
          {`Service status: ${apiStatus}`}
        </p>
      </footer>
    </div>
  )
}