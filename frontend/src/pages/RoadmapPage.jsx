import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'

const PRIORITY_STYLES = {
  high: 'bg-red-100 text-red-800',
  medium: 'bg-amber-100 text-amber-800',
  low: 'bg-slate-100 text-slate-700',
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
      <Link to={`/gap/${matchId}`} className="text-sm font-medium text-indigo-700">
        ← Back to skill gap
      </Link>
      <h2 className="mt-3 text-xl font-semibold text-slate-900">Learning roadmap</h2>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {roadmap === null && !error && <p className="mt-4 text-slate-600">Loading...</p>}

      {roadmap && (
        <>
          <p className="mt-2 text-sm text-slate-600">
            {`${roadmap.completed} of ${roadmap.total} skills completed`}
          </p>

          {roadmap.items.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-white p-6 text-slate-600 shadow-sm">
              Nothing to learn for this job. Every skill it lists was found on your resume.
            </p>
          ) : (
            <ol aria-label="Learning roadmap" className="mt-4 space-y-4">
              {roadmap.items.map((item) => (
                <li key={item.skill} className="rounded-2xl bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold text-slate-900">
                        {`${item.order}. ${item.skill}`}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[item.priority]}`}
                      >
                        {`${item.priority} priority`}
                      </span>
                    </div>
                    <select
                      aria-label={`Progress for ${item.skill}`}
                      value={item.progress}
                      disabled={saving === item.skill}
                      onChange={(event) => changeProgress(item.skill, event.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm text-slate-900"
                    >
                      {PROGRESS_OPTIONS.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <p className="mt-2 text-sm text-slate-700">{item.advice}</p>

                  {item.has_curated_resources ? (
                    <>
                      <h4 className="mt-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
                        Suggested learning path
                      </h4>
                      <ol
                        aria-label={`Learning path for ${item.skill}`}
                        className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700"
                      >
                        {item.path.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>

                      <h4 className="mt-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
                        Free resources
                      </h4>
                      <ul aria-label={`Resources for ${item.skill}`} className="mt-2 space-y-2">
                        {item.resources.map((resource) => (
                          <li key={resource.url} className="text-sm">
                            <a
                              href={resource.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-indigo-700 underline"
                            >
                              {resource.title}
                            </a>
                            <p className="text-xs text-slate-500">
                              {`${resource.level} · ${resource.note}`}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                      No curated resources for this skill yet. Try the official documentation
                      for {item.skill}.
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}

          <p className="mt-6 text-xs text-slate-500">{roadmap.notice}</p>
        </>
      )}
    </section>
  )
}