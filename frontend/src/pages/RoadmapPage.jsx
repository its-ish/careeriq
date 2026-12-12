import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'

const PRIORITY_STYLES = {
  high: 'bg-blood text-paper',
  medium: 'bg-warning-bg text-warning',
  low: 'bg-line text-ink',
}

const PROGRESS_OPTIONS = [
  ['not_started', 'Not started'],
  ['in_progress', 'In progress'],
  ['done', 'Done'],
]

export default function RoadmapPage() {
  const { matchId } = useParams()
  const { logout } = useAuth()
  const [roadmap, setRoadmap] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState('')

  useEffect(() => {
    let cancelled = false
    apiRequest(`/api/matches/${matchId}/roadmap`)
      .then((data) => {
        if (!cancelled) setRoadmap(data)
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

  async function changeProgress(skill, progress) {
    setError('')
    setSaving(skill)
    try {
      const data = await apiRequest(`/api/matches/${matchId}/roadmap/progress`, {
        method: 'PATCH',
        json: { skill, progress },
      })
      setRoadmap(data)
    } catch (err) {
      if (err.status === 401) logout()
      setError(err.message)
    } finally {
      setSaving('')
    }
  }

  return (
    <section>
      <Link to={`/gap/${matchId}`} className="link text-sm">
        ← Back to skill gap
      </Link>
      <h2 className="page-title mt-4">Learning roadmap</h2>

      {error && (
        <p role="alert" className="alert alert-error mt-4">
          {error}
        </p>
      )}
      {roadmap === null && !error && <p className="mt-4 text-muted">Loading...</p>}

      {roadmap && (
        <>
          <p className="mt-2 text-sm text-muted">
            {`${roadmap.completed} of ${roadmap.total} skills completed`}
          </p>

          {roadmap.items.length === 0 ? (
            <p className="card mt-6 p-6 text-muted">
              Nothing to learn for this job. Every skill it lists was found on your resume.
            </p>
          ) : (
            <ol aria-label="Learning roadmap" className="mt-6 space-y-4">
              {roadmap.items.map((item) => (
                <li key={item.skill} className="card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="section-title">{`${item.order}. ${item.skill}`}</h3>
                      <span className={`badge ${PRIORITY_STYLES[item.priority]}`}>
                        {`${item.priority} priority`}
                      </span>
                    </div>
                    <select
                      aria-label={`Progress for ${item.skill}`}
                      value={item.progress}
                      disabled={saving === item.skill}
                      onChange={(event) => changeProgress(item.skill, event.target.value)}
                      className="field w-auto py-1 text-sm"
                    >
                      {PROGRESS_OPTIONS.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <p className="mt-3 text-sm text-ink">{item.advice}</p>

                  {item.has_curated_resources ? (
                    <>
                      <h4 className="eyebrow mt-5">Suggested learning path</h4>
                      <ol
                        aria-label={`Learning path for ${item.skill}`}
                        className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink"
                      >
                        {item.path.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>

                      <h4 className="eyebrow mt-5">Free resources</h4>
                      <ul aria-label={`Resources for ${item.skill}`} className="mt-2 space-y-2">
                        {item.resources.map((resource) => (
                          <li key={resource.url} className="text-sm">
                            <a
                              href={resource.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="link"
                            >
                              {resource.title}
                            </a>
                            <p className="text-xs text-muted">
                              {`${resource.level} · ${resource.note}`}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="alert alert-info mt-5">
                      No curated resources for this skill yet. Try the official documentation
                      for {item.skill}.
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}

          <p className="mt-6 text-xs text-muted">{roadmap.notice}</p>
        </>
      )}
    </section>
  )
}