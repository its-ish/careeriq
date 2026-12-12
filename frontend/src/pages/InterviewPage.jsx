import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'

const CATEGORIES = [
  ['technical', 'Technical questions'],
  ['resume', 'Questions about your resume'],
  ['hr', 'HR questions'],
]

const PROGRESS_OPTIONS = [
  ['to_practise', 'To practise'],
  ['practising', 'Practising'],
  ['confident', 'Confident'],
]

const DIFFICULTY_STYLES = {
  easy: 'bg-whisper text-ink',
  medium: 'bg-mist text-ink',
  hard: 'bg-ink text-cream',
}

function ProgressSelect({ text, value, onChange }) {
  return (
    <select
      aria-label={`Progress for "${text}"`}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="field w-auto py-1 text-xs"
    >
      {PROGRESS_OPTIONS.map(([optionValue, label]) => (
        <option key={optionValue} value={optionValue}>
          {label}
        </option>
      ))}
    </select>
  )
}

export default function InterviewPage() {
  const { logout } = useAuth()
  const [applications, setApplications] = useState(null)
  const [resumes, setResumes] = useState(null)
  const [applicationId, setApplicationId] = useState('')
  const [resumeId, setResumeId] = useState('')
  const [questionSet, setQuestionSet] = useState(null)
  const [saved, setSaved] = useState(null)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const application = applications?.find((item) => String(item.id) === applicationId)
  const jobId = application?.job_id

  useEffect(() => {
    let cancelled = false
    Promise.all([
      apiRequest('/api/applications?limit=100&offset=0'),
      apiRequest('/api/resumes'),
    ])
      .then(([page, resumeList]) => {
        if (cancelled) return
        setApplications(page.items)
        setResumes(resumeList)
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) logout()
        setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [logout])

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/questions/saved')
      .then((data) => {
        if (!cancelled) setSaved(data)
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) logout()
        setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [logout, refreshKey])

  useEffect(() => {
    if (!jobId) return undefined
    let cancelled = false
    const query = resumeId ? `?resume_id=${resumeId}` : ''
    apiRequest(`/api/jobs/${jobId}/questions${query}`)
      .then((data) => {
        if (cancelled) return
        setQuestionSet(data)
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) logout()
        setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [jobId, resumeId, refreshKey, logout])

  function handleJobChange(event) {
    setApplicationId(event.target.value)
    setQuestionSet(null)
    setError('')
  }

  function handleResumeChange(event) {
    setResumeId(event.target.value)
    setQuestionSet(null)
  }

  async function run(action) {
    setError('')
    try {
      await action()
      setRefreshKey((key) => key + 1)
    } catch (err) {
      if (err.status === 401) logout()
      setError(err.message)
    }
  }

  function saveQuestion(text) {
    return run(() =>
      apiRequest(`/api/jobs/${jobId}/questions/saved`, {
        method: 'POST',
        json: { text, resume_id: resumeId ? Number(resumeId) : null },
      }),
    )
  }

  function changeProgress(id, progress) {
    return run(() =>
      apiRequest(`/api/questions/saved/${id}`, { method: 'PATCH', json: { progress } }),
    )
  }

  function removeSaved(id) {
    return run(() => apiRequest(`/api/questions/saved/${id}`, { method: 'DELETE' }))
  }

  const loaded = applications !== null && resumes !== null

  return (
    <section>
      <h2 className="page-title">Interview preparation</h2>
      <p className="mt-2 text-sm text-muted">
        Pick a job to practise for. Add a resume to include questions about your own skills.
      </p>

      <div className="card mt-6 grid gap-4 p-4 sm:grid-cols-2">
        <div>
          <label htmlFor="interview-job" className="label">
            Job application
          </label>
          <select
            id="interview-job"
            value={applicationId}
            onChange={handleJobChange}
            disabled={!loaded}
            className="field mt-1"
          >
            <option value="">{loaded ? 'Choose a job application' : 'Loading...'}</option>
            {applications?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.job_title} at {item.company_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="interview-resume" className="label">
            Resume (optional)
          </label>
          <select
            id="interview-resume"
            value={resumeId}
            onChange={handleResumeChange}
            disabled={!loaded}
            className="field mt-1"
          >
            <option value="">No resume</option>
            {resumes?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.file_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p role="alert" className="alert alert-error mt-4">
          {error}
        </p>
      )}

      {!jobId && loaded && (
        <p className="mt-6 text-muted">Choose a job to see practice questions.</p>
      )}

      {jobId && questionSet === null && !error && (
        <p className="mt-6 text-muted">Loading questions...</p>
      )}

      {questionSet?.needs_analysis && (
        <p className="alert alert-warning mt-6">
          This job has a description but has not been analysed yet, so only HR questions are
          available.{' '}
          <Link to="/analyze" className="link">
            Analyze job
          </Link>{' '}
          to get questions about its skills.
        </p>
      )}

      {questionSet && (
        <div className="mt-8 space-y-8">
          {CATEGORIES.map(([category, title]) => {
            const items = questionSet.questions.filter((item) => item.category === category)
            if (items.length === 0) return null
            return (
              <div key={category}>
                <h3 className="section-title">{title}</h3>
                <ul aria-label={title} className="mt-3 space-y-3">
                  {items.map((item) => (
                    <li key={item.text} className="card p-4">
                      <p className="text-ink">{item.text}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                        <span className={`badge ${DIFFICULTY_STYLES[item.difficulty]}`}>
                          {item.difficulty}
                        </span>
                        {item.skill && <span className="text-muted">{item.skill}</span>}
                        <div className="ml-auto">
                          {item.saved ? (
                            <ProgressSelect
                              text={item.text}
                              value={item.progress}
                              onChange={(progress) => changeProgress(item.saved_id, progress)}
                            />
                          ) : (
                            <button
                              type="button"
                              aria-label={`Save question: ${item.text}`}
                              onClick={() => saveQuestion(item.text)}
                              className="btn btn-secondary px-3 py-1 text-xs"
                            >
                              Save
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
          <p className="text-xs text-muted">{questionSet.notice}</p>
        </div>
      )}

      <h3 className="section-title mt-12">Saved questions</h3>
      {saved === null && !error && <p className="mt-2 text-muted">Loading...</p>}
      {saved && (
        <p className="mt-1 text-sm text-muted">
          {`To practise: ${saved.counts.to_practise} · Practising: ${saved.counts.practising} · Confident: ${saved.counts.confident}`}
        </p>
      )}
      {saved && saved.items.length === 0 && (
        <p className="mt-2 text-muted">No saved questions yet.</p>
      )}
      {saved && saved.items.length > 0 && (
        <ul aria-label="Saved questions" className="mt-3 space-y-3">
          {saved.items.map((item) => (
            <li key={item.id} className="card p-4">
              <p className="text-xs text-muted">
                {item.job_title}
                {item.company_name ? ` at ${item.company_name}` : ''}
              </p>
              <p className="mt-1 text-ink">{item.text}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                <span className={`badge ${DIFFICULTY_STYLES[item.difficulty]}`}>
                  {item.difficulty}
                </span>
                <ProgressSelect
                  text={item.text}
                  value={item.progress}
                  onChange={(progress) => changeProgress(item.id, progress)}
                />
                <button
                  type="button"
                  aria-label={`Remove saved question: ${item.text}`}
                  onClick={() => removeSaved(item.id)}
                  className="btn btn-danger ml-auto px-3 py-1 text-xs"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}