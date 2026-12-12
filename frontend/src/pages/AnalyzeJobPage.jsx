import { useEffect, useState } from 'react'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'

function SkillList({ title, skills, tone }) {
  return (
    <div className="mt-5">
      <h4 className="eyebrow">{title}</h4>
      {skills.length === 0 ? (
        <p className="mt-2 text-sm text-muted">None found.</p>
      ) : (
        <ul aria-label={title} className="mt-2 flex flex-wrap gap-2">
          {skills.map((skill) => (
            <li key={skill.name} className={`rounded-full px-3 py-1 text-sm font-medium ${tone}`}>
              {skill.name}
              <span className="ml-2 text-xs font-normal">{skill.category}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function AnalyzeJobPage() {
  const { logout } = useAuth()
  const [applications, setApplications] = useState(null)
  const [selectedId, setSelectedId] = useState('')
  const [description, setDescription] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [analyzing, setAnalyzing] = useState(false)

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/applications?limit=100&offset=0')
      .then((data) => {
        if (!cancelled) setApplications(data.items)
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

  function handleSelect(event) {
    const id = event.target.value
    setSelectedId(id)
    setResult(null)
    setError('')
    const application = applications.find((item) => String(item.id) === id)
    setDescription(application?.job_description ?? '')
  }

  async function handleAnalyze(event) {
    event.preventDefault()
    setError('')
    const application = applications?.find((item) => String(item.id) === selectedId)
    if (!application) {
      setError('Choose an application first.')
      return
    }
    if (!description.trim()) {
      setError('Paste a job description first.')
      return
    }

    setAnalyzing(true)
    try {
      const data = await apiRequest('/api/jobs/analyze', {
        method: 'POST',
        json: { job_id: application.job_id, description },
      })
      setResult(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setAnalyzing(false)
    }
  }

  const required = result?.skills.filter((skill) => skill.is_required) ?? []
  const preferred = result?.skills.filter((skill) => !skill.is_required) ?? []

  return (
    <section>
      <h2 className="page-title">Analyze a job description</h2>
      <p className="mt-2 text-sm text-muted">
        Pick an application, paste its job description and CareerIQ finds the skills it
        mentions. Analysing saves the description you paste on that job.
      </p>

      <form onSubmit={handleAnalyze} className="card mt-6 space-y-4 p-6">
        <div>
          <label htmlFor="application" className="label">
            Application
          </label>
          <select
            id="application"
            value={selectedId}
            onChange={handleSelect}
            disabled={applications === null}
            className="field mt-1"
          >
            <option value="">
              {applications === null ? 'Loading...' : 'Choose an application'}
            </option>
            {applications?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.job_title} at {item.company_name}
              </option>
            ))}
          </select>
          {applications !== null && applications.length === 0 && (
            <p className="mt-2 text-sm text-muted">
              You have no applications yet. Add one first, then come back.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="jd" className="label">
            Job description
          </label>
          <textarea
            id="jd"
            rows={10}
            maxLength={20000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="field mt-1"
          />
        </div>

        <button type="submit" disabled={analyzing} className="btn btn-primary">
          {analyzing ? 'Analyzing...' : 'Analyze'}
        </button>
      </form>

      {error && (
        <p role="alert" className="alert alert-error mt-4">
          {error}
        </p>
      )}

      {result && (
        <article className="card mt-6 p-6">
          <h3 className="section-title">Skills found</h3>
          {result.skills.length === 0 ? (
            <p className="mt-2 text-muted">
              No skills from our list were found. The list covers common technical skills
              and does not include everything.
            </p>
          ) : (
            <>
              <SkillList title="Required skills" skills={required} tone="bg-ink text-cream" />
              <SkillList
                title="Preferred skills"
                skills={preferred}
                tone="bg-whisper text-ink"
              />
            </>
          )}
          {result.years_of_experience !== null && (
            <p className="mt-5 text-sm text-ink">
              Experience mentioned: {result.years_of_experience} years
            </p>
          )}
          <p className="alert alert-info mt-5">
            Skills are matched against a fixed list. Required and preferred are guessed
            from wording such as "nice to have", so please check them yourself.
          </p>
        </article>
      )}
    </section>
  )
}