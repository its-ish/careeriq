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
  easy: 'bg-green-100 text-green-800',
  medium: 'bg-amber-100 text-amber-800',
  hard: 'bg-red-100 text-red-800',
}

function ProgressSelect({ text, value, onChange }) {
  return (
    <select
      aria-label={`Progress for "${text}"`}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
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
      <h2 className="text-xl font-semibold text-slate-900">Interview preparation</h2>
      <p className="mt-1 text-sm text-slate-600">
        Pick a job to practise for. Add a resume to include questions about your own skills.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="interview-job" className="block text-sm font-medium text-slate-700">
            Job application
          </label>
          <select
            id="interview-job"
            value={applicationId}
            onChange={handleJobChange}
            disabled={!loaded}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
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
          <label htmlFor="interview-resume" className="block text-sm font-medium text-slate-700">
            Resume (optional)
          </label>
          <select
            id="interview-resume"
            value={resumeId}
            onChange={handleResumeChange}
            disabled={!loaded}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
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
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {!jobId && loaded && (
        <p className="mt-6 text-slate-600">Choose a job to see practice questions.</p>
      )}

      {jobId && questionSet === null && !error && (
        <p className="mt-6 text-slate-600">Loading questions...</p>
      )}

      {questionSet?.needs_analysis && (
        <p className="mt-6 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          This job has a description but has not been analysed yet, so only HR questions are
          available.{' '}
          <Link to="/analyze" className="font-medium underline">
            Analyze job
          </Link>{' '}
          to get questions about its skills.
        </p>
      )}

      {questionSet && (
        <div className="mt-6 space-y-6">
          {CATEGORIES.map(([category, title]) => {
            const items = questionSet.questions.filter((item) => item.category === category)
            if (items.length === 0) return null
            return (
              <div key={category}>
                <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
                <ul aria-label={title} className="mt-2 space-y-3">
                  {items.map((item) => (
                    <li key={item.text} className="rounded-xl bg-white p-4 shadow-sm">
                      <p className="text-slate-900">{item.text}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${DIFFICULTY_STYLES[item.difficulty]}`}
                        >
                          {item.difficulty}
                        </span>
                        {item.skill && <span className="text-slate-500">{item.skill}</span>}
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
                              className="rounded-lg border border-indigo-300 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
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
          <p className="text-xs text-slate-500">{questionSet.notice}</p>
        </div>
      )}

      <h3 className="mt-10 text-lg font-semibold text-slate-900">Saved questions</h3>
      {saved === null && !error && <p className="mt-2 text-slate-600">Loading...</p>}
      {saved && (
        <p className="mt-1 text-sm text-slate-600">
          {`To practise: ${saved.counts.to_practise} · Practising: ${saved.counts.practising} · Confident: ${saved.counts.confident}`}
        </p>
      )}
      {saved && saved.items.length === 0 && (
        <p className="mt-2 text-slate-600">No saved questions yet.</p>
      )}
      {saved && saved.items.length > 0 && (
        <ul aria-label="Saved questions" className="mt-3 space-y-3">
          {saved.items.map((item) => (
            <li key={item.id} className="rounded-xl bg-white p-4 shadow-sm">
              <p className="text-xs text-slate-500">
                {item.job_title}
                {item.company_name ? ` at ${item.company_name}` : ''}
              </p>
              <p className="mt-1 text-slate-900">{item.text}</p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${DIFFICULTY_STYLES[item.difficulty]}`}
                >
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
                  className="ml-auto font-medium text-red-700"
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