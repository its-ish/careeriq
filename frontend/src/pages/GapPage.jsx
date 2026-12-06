import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'

const PRIORITY_STYLES = {
  high: 'bg-red-100 text-red-800',
  medium: 'bg-amber-100 text-amber-800',
  low: 'bg-slate-100 text-slate-700',
}

function GapGroup({ title, items, tone }) {
  return (
    <div className="mt-6">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">None</p>
      ) : (
        <ul aria-label={title} className="mt-2 space-y-2">
          {items.map((item) => (
            <li key={item.name} className={`rounded-xl p-3 text-sm ${tone}`}>
              <span className="font-medium">{item.name}</span>
              <span className="ml-2 text-xs opacity-70">
                {item.is_required ? 'Required' : 'Preferred'} · {item.category}
              </span>
              {item.related_skills_you_have.length > 0 && (
                <p className="mt-1 text-xs">
                  You have: {item.related_skills_you_have.join(', ')}
                </p>
              )}
              {item.other_jobs_requesting > 0 && (
                <p className="mt-1 text-xs">
                  {item.other_jobs_requesting} other job(s) you track also list it.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function GapPage() {
  const { matchId } = useParams()
  const { logout } = useAuth()
  const [gap, setGap] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiRequest(`/api/matches/${matchId}/gap`)
      .then((data) => {
        if (!cancelled) setGap(data)
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) logout()
        setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [matchId, logout])

  return (
    <section>
      <Link to="/match" className="text-sm font-medium text-indigo-700">
        ← Back to match
      </Link>
      <h2 className="mt-3 text-xl font-semibold text-slate-900">Skill gap and plan</h2>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {gap === null && !error && <p className="mt-4 text-slate-600">Loading...</p>}

      {gap && (
        <article className="mt-4 rounded-2xl bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">Improvement plan</h3>
          {gap.plan.length === 0 ? (
            <p className="mt-2 text-slate-600">
              No gaps found. Every skill this job lists was found on your resume.
            </p>
          ) : (
            <ol aria-label="Improvement plan" className="mt-3 space-y-3">
              {gap.plan.map((step) => (
                <li key={step.skill} className="rounded-xl bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {step.order}. {step.skill}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[step.priority]}`}
                    >
                      {step.priority} priority
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{step.advice}</p>
                </li>
              ))}
            </ol>
          )}

          <GapGroup
            title="Matched skills"
            items={gap.matched}
            tone="bg-green-50 text-green-900"
          />
          <GapGroup
            title="Partially matched skills"
            items={gap.partial}
            tone="bg-amber-50 text-amber-900"
          />
          <GapGroup title="Missing skills" items={gap.missing} tone="bg-red-50 text-red-900" />

          <Link
            to={`/roadmap/${matchId}`}
            className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            View learning roadmap
          </Link>

          <p className="mt-4 text-xs text-slate-500">{gap.notice}</p>
        </article>
      )}
    </section>
  )
}