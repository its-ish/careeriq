import { useEffect, useState } from 'react'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'

function SkillList({ title, skills, tone }) {
  return (
    <div className="mt-4">
      <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </h4>
      {skills.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">None found.</p>
      ) : (
        <ul aria-label={title} className="mt-2 flex flex-wrap gap-2">
          {skills.map((skill) => (
            <li key={skill.name} className={`rounded-full px-3 py-1 text-sm ${tone}`}>
              {skill.name}
              <span className="ml-2 text-xs opacity-70">{skill.category}</span>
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
      <h2 className="text-xl font-semibold text-slate-900">Analyze a job description</h2>
      <p className="mt-1 text-sm text-slate-600">
        Pick an application, paste its job description and CareerIQ finds the skills it
        mentions. Analysing saves the description you paste on that job.
      </p>

      <form onSubmit={handleAnalyze} className="mt-4 space-y-4">
        <div>
          <label htmlFor="application" className="block text-sm font-medium text-slate-700">
            Application
          </label>
          <select
            id="application"
            value={selectedId}
            onChange={handleSelect}
            disabled={applications === null}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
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
            <p className="mt-2 text-sm text-slate-600">
              You have no applications yet. Add one first, then come back.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="jd" className="block text-sm font-medium text-slate-700">
            Job description
          </label>
          <textarea
            id="jd"
            rows={10}
            maxLength={20000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <button
          type="submit"
          disabled={analyzing}
          className="rounded-lg bg-indigo-600 px-5 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {analyzing ? 'Analyzing...' : 'Analyze'}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {result && (
        <article className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">Skills found</h3>
          {result.skills.length === 0 ? (
            <p className="mt-2 text-slate-600">
              No skills from our list were found. The list covers common technical skills
              and does not include everything.
            </p>
          ) : (
            <>
              <SkillList
                title="Required skills"
                skills={required}
                tone="bg-indigo-50 text-indigo-700"
              />
              <SkillList
                title="Preferred skills"
                skills={preferred}
                tone="bg-slate-100 text-slate-700"
              />
            </>
          )}
          {result.years_of_experience !== null && (
            <p className="mt-4 text-sm text-slate-700">
              Experience mentioned: {result.years_of_experience} years
            </p>
          )}
          <p className="mt-4 text-xs text-slate-500">
            Skills are matched against a fixed list. Required and preferred are guessed
            from wording such as "nice to have", so please check them yourself.
          </p>
        </article>
      )}
    </section>
  )
}