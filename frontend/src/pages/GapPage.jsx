import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'

const PRIORITY_STYLES = {
  high: 'bg-blood text-paper',
  medium: 'bg-warning-bg text-warning',
  low: 'bg-line text-ink',
}

function GapGroup({ title, items, tone }) {
  return (
    <div className="mt-8">
      <h3 className="eyebrow font-sans">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted">None</p>
      ) : (
        <ul aria-label={title} className="mt-2 space-y-2">
          {items.map((item) => (
            <li key={item.name} className={`rounded-lg p-3 text-sm ${tone}`}>
              <span className="font-medium">{item.name}</span>
              <span className="ml-2 text-xs">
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
      <Link to="/match" className="link text-sm">
        ← Back to match
      </Link>
      <h2 className="page-title mt-4">Skill gap and plan</h2>

      {error && (
        <p role="alert" className="alert alert-error mt-4">
          {error}
        </p>
      )}
      {gap === null && !error && <p className="mt-4 text-muted">Loading...</p>}

      {gap && (
        <article className="card mt-6 p-6">
          <h3 className="section-title">Improvement plan</h3>
          {gap.plan.length === 0 ? (
            <p className="mt-2 text-muted">
              No gaps found. Every skill this job lists was found on your resume.
            </p>
          ) : (
            <ol aria-label="Improvement plan" className="mt-3 space-y-3">
              {gap.plan.map((step) => (
                <li key={step.skill} className="rounded-lg border border-line bg-cream/50 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-semibold text-ink">
                      {step.order}. {step.skill}
                    </span>
                    <span className={`badge ${PRIORITY_STYLES[step.priority]}`}>
                      {step.priority} priority
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-ink">{step.advice}</p>
                </li>
              ))}
            </ol>
          )}

          <GapGroup
            title="Matched skills"
            items={gap.matched}
            tone="bg-success-bg text-success"
          />
          <GapGroup
            title="Partially matched skills"
            items={gap.partial}
            tone="bg-warning-bg text-warning"
          />
          <GapGroup title="Missing skills" items={gap.missing} tone="bg-danger-bg text-danger" />

          <Link to={`/roadmap/${matchId}`} className="btn btn-primary mt-8">
            View learning roadmap
          </Link>

          <p className="mt-4 text-xs text-muted">{gap.notice}</p>
        </article>
      )}
    </section>
  )
}